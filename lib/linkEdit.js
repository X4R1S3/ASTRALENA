// Finds what an edited group message now says, including WhatsApp's encrypted
// edits. Decryption adapted from Kord-AI (core/func.js), GNU GPL v3.
const { hkdfSync, createDecipheriv } = require('crypto');
const store = require('./messageStore');
const baileys = require('./baileys');

const WRAPPERS = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2',
    'viewOnceMessageV2Extension', 'documentWithCaptionMessage', 'botForwardedMessage'];

function bytes(value) {
    if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
    if (typeof value === 'string') return Buffer.from(value, 'base64');
    if (value?.type === 'Buffer') return Buffer.from(value.data);
    return Buffer.alloc(0);
}

// Every string a reader could see (or tap) in a message, quoted content excluded.
function allText(node, depth = 0, out = []) {
    if (!node || depth > 8) return out;
    if (typeof node === 'string') { out.push(node); return out; }
    if (typeof node !== 'object' || ArrayBuffer.isView(node) || node.type === 'Buffer') return out;
    for (const [key, value] of Object.entries(node)) {
        if (/^(contextInfo|messageContextInfo|quotedMessage|url|directPath|jpegThumbnail|key|mimetype|fileName)$/.test(key)) continue;
        // A document's title is normally just its file name.
        if (key === 'title' && node.fileName) continue;
        allText(value, depth + 1, out);
    }
    return out;
}

const stripDevice = (id) => id.replace(/:\d+(?=@)/, '');

function normalizeJid(value) {
    if (typeof value !== 'string' || !value) return null;
    try { return stripDevice(baileys.jidNormalizedUser ? baileys.jidNormalizedUser(value) : value); }
    catch { return stripDevice(value); }
}

// In a group, the editor is identified by `participant`. In a DM there is no
// `participant` at all — WhatsApp derives the edit key from the chat's own
// remoteJid and the account JIDs on each end instead. Gathering every id a
// message could plausibly carry (adapted from Cody-AI's editDecrypt.js,
// GNU GPL v3) is what makes DM edits decrypt, not just group ones.
function candidateJids(raw, original, target, sock) {
    const values = [
        raw?.key?.participant, raw?.key?.participantAlt, raw?.key?.remoteJid, raw?.key?.remoteJidAlt,
        original?.key?.participant, original?.key?.participantAlt, original?.key?.remoteJid, original?.key?.remoteJidAlt,
        target?.participant, target?.participantAlt, target?.remoteJid,
        sock?.user?.id, sock?.user?.lid, sock?.authState?.creds?.me?.id, sock?.authState?.creds?.me?.lid,
    ];
    const seen = new Set();
    for (const value of values) {
        const id = normalizeJid(value);
        if (id) seen.add(id);
    }
    return [...seen];
}

function decrypt(raw, secretEdit, sock) {
    const target = secretEdit.targetMessageKey;
    const original = store.getMessage({ remoteJid: raw.key.remoteJid, id: target?.id });
    if (!original) return null;
    const secret = bytes(original.message?.messageContextInfo?.messageSecret);
    const iv = bytes(secretEdit.encIv);
    const payload = bytes(secretEdit.encPayload);
    if (secret.length !== 32 || iv.length !== 12 || payload.length <= 16) return null;

    const candidates = candidateJids(raw, original, target, sock);
    for (const author of candidates) {
        for (const editor of candidates) {
            try {
                const info = Buffer.from(target.id + author + editor + 'Message Edit');
                const key = Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(32), info, 32));
                const cipher = createDecipheriv('aes-256-gcm', key, iv);
                cipher.setAuthTag(payload.subarray(-16));
                const plain = Buffer.concat([cipher.update(payload.subarray(0, -16)), cipher.final()]);
                const message = baileys.proto.Message.decode(plain);
                return { id: target.id, content: message.protocolMessage?.editedMessage || message };
            } catch { /* try the next id pair */ }
        }
    }
    return null;
}

// Just what the person typed: the message text or the media caption.
function bodyOf(node) {
    let content = node?.message || node;
    for (let depth = 0; content && depth < 6; depth++) {
        const inner = content.protocolMessage?.editedMessage
            || WRAPPERS.concat('editedMessage').map((name) => content[name]?.message).find(Boolean);
        if (!inner) break;
        content = inner;
    }
    if (!content) return '';
    if (typeof content.conversation === 'string' && content.conversation) return content.conversation;
    for (const part of Object.values(content)) {
        const text = part?.text || part?.caption;
        if (typeof text === 'string') return text;
    }
    return '';
}

/** @param {object} raw @param {object} [sock] the live connection, needed only to decrypt a DM edit
 *  @returns {{id: string, text: string, body: string} | null} */
function readEdit(raw, sock) {
    let content = raw?.message;
    for (let depth = 0; content && depth < 8; depth++) {
        if (content.secretEncryptedMessage) {
            const type = content.secretEncryptedMessage.secretEncType;
            const edit = baileys.proto?.Message?.SecretEncryptedMessage?.SecretEncType?.MESSAGE_EDIT;
            if (type !== 'MESSAGE_EDIT' && type !== edit) return null;
            const found = decrypt(raw, content.secretEncryptedMessage, sock);
            return found && { id: found.id, text: allText(found.content).join(' '), body: bodyOf(found.content) };
        }
        const protocol = content.protocolMessage;
        if (protocol?.editedMessage) {
            return { id: protocol.key?.id, text: allText(protocol.editedMessage).join(' '), body: bodyOf(protocol.editedMessage) };
        }
        if (content.editedMessage?.message) {
            const inner = content.editedMessage.message;
            const nested = inner.protocolMessage;
            const edited = nested?.editedMessage || inner;
            return { id: nested?.key?.id || raw.key.id, text: allText(edited).join(' '), body: bodyOf(edited) };
        }
        content = WRAPPERS.map((name) => content[name]?.message).find(Boolean);
    }
    return null;
}

module.exports = { readEdit, allText };

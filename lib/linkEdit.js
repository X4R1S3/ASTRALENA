// Finds what an edited group message now says, including WhatsApp's encrypted
// edits. Decryption adapted from Kord-AI (core/func.js), GNU GPL v3.
const { hkdfSync, createDecipheriv } = require('crypto');
const store = require('./messageStore');
const baileys = require('./baileys');

const WRAPPERS = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2',
    'viewOnceMessageV2Extension', 'documentWithCaptionMessage'];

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

const ids = (key) => [...new Set([key?.participant, key?.participantAlt]
    .filter(Boolean).map((id) => id.replace(/:\d+(?=@)/, '')))];

function decrypt(raw, secretEdit) {
    const target = secretEdit.targetMessageKey;
    const original = store.getMessage({ remoteJid: raw.key.remoteJid, id: target?.id });
    if (!original) return null;
    const secret = bytes(original.message?.messageContextInfo?.messageSecret);
    const iv = bytes(secretEdit.encIv);
    const payload = bytes(secretEdit.encPayload);
    if (secret.length !== 32 || iv.length !== 12 || payload.length <= 16) return null;

    const editors = ids(raw.key);
    for (const author of ids(original.key)) {
        if (!editors.length) break;
        for (const editor of editors) {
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

/** @returns {{id: string, text: string} | null} */
function readEdit(raw) {
    let content = raw?.message;
    for (let depth = 0; content && depth < 8; depth++) {
        if (content.secretEncryptedMessage) {
            const type = content.secretEncryptedMessage.secretEncType;
            const edit = baileys.proto?.Message?.SecretEncryptedMessage?.SecretEncType?.MESSAGE_EDIT;
            if (type !== 'MESSAGE_EDIT' && type !== edit) return null;
            const found = decrypt(raw, content.secretEncryptedMessage);
            return found && { id: found.id, text: allText(found.content).join(' ') };
        }
        const protocol = content.protocolMessage;
        if (protocol?.editedMessage) {
            return { id: protocol.key?.id, text: allText(protocol.editedMessage).join(' ') };
        }
        if (content.editedMessage?.message) {
            const inner = content.editedMessage.message;
            const nested = inner.protocolMessage;
            return { id: nested?.key?.id || raw.key.id, text: allText(nested?.editedMessage || inner).join(' ') };
        }
        content = WRAPPERS.map((name) => content[name]?.message).find(Boolean);
    }
    return null;
}

module.exports = { readEdit, allText };

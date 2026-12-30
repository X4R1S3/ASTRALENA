/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

const { getContentType, downloadContentFromMessage } = require('../../lib/baileys');
const store = require('../../lib/messageStore');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'quoted',
    aliases: ['getquoted'],
    category: 'general',
    reactions: { start: '🌙' },
    description: 'Extract a replied text or media message',

    async execute(sock, m, { args, reply }) {
        const ctx = m.contextInfo || m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo || {};
        const quoted = m.quoted?.message || m.quoted?.msg || ctx.quotedMessage;
        if (!quoted) return reply('Reply to a message first');

        const repliedMessage = m.quoted?.key ? store.getMessage(m.quoted.key) : null;
        let taggedReply = getContextInfo(repliedMessage?.message || repliedMessage) ||
            getContextInfo(quoted) || getContextInfo(m.quoted?.msg) || getContextInfo(m.quoted?.message);

        if (!taggedReply && ctx.stanzaId) {
            const stored = store.getMessage({ remoteJid: m.chat, id: ctx.stanzaId });
            if (stored?.message) taggedReply = getContextInfo(stored.message);
        }
        if (!taggedReply?.quotedMessage) return reply('Reply to a message that itself replies to another message');
        const full = store.getMessage({ remoteJid: m.chat, id: taggedReply.stanzaId });
        const original = full?.message || taggedReply.quotedMessage;
        const originalCtx = taggedReply;
        const quotedSender = originalCtx.participant || originalCtx.participantAlt || ctx.participant || m.quoted?.sender;
        const key = {
            remoteJid: originalCtx.remoteJid || m.chat,
            id: originalCtx.stanzaId || m.quoted?.key?.id || `quoted-${Date.now()}`,
            participant: originalCtx.participant || m.quoted?.key?.participant,
            fromMe: false,
        };
        store.saveMessage({ key, message: original, pushName: originalCtx.pushName || '' });
        return forward(sock, m.chat, original, quotedSender, m);
    }
};

function getContextInfo(message, seen = new Set()) {
    if (!message || typeof message !== 'object' || seen.has(message)) return null;
    seen.add(message);
    const msg = unwrap(message);
    if (!msg || typeof msg !== 'object') return null;
    if (msg.contextInfo?.quotedMessage) return msg.contextInfo;
    if (message.contextInfo?.quotedMessage) return message.contextInfo;
    const CONTEXT_KEYS = [
        'extendedTextMessage', 'imageMessage', 'videoMessage', 'audioMessage',
        'documentMessage', 'stickerMessage', 'contactMessage', 'locationMessage',
        'documentWithCaptionMessage',
    ];
    for (const key of CONTEXT_KEYS) {
        const ctx = msg[key]?.contextInfo;
        if (ctx?.quotedMessage) return ctx;
    }
    for (const value of Object.values(msg)) {
        const nested = getContextInfo(value, seen);
        if (nested) return nested;
    }
    return null;
}

async function forward(sock, chat, message, sender, m) {
    const unwrapped = unwrap(message);
    const type = getContentType(unwrapped);
    const body = unwrapped?.[type];
    const normalizedType = type === 'documentWithCaptionMessage' ? 'documentMessage' : type;
    const mention = sender ? [sender] : [];
    const from = sender ? `From @${sender.split('@')[0]}\n` : '';
    if (!type || body == null) return sock.sendMessage(chat, { text: `${from}Unable to read the quoted message.`, mentions: mention });
    if (normalizedType === 'conversation' || normalizedType === 'extendedTextMessage') {
        const text = typeof body === 'string' ? body : body.text || '';
        return sock.sendMessage(chat, { text: `${from}${text}`, mentions: mention });
    }
    const mediaTypes = { imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio', documentMessage: 'document', stickerMessage: 'sticker' };
    const kind = mediaTypes[type];
    if (!kind) return sock.sendMessage(chat, { text: `${from}Unsupported message type: ${type}`, mentions: mention });
    const stream = await downloadContentFromMessage(body, kind);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) return sock.sendMessage(chat, { text: `${from}The media is no longer available.`, mentions: mention });
    const caption = body.caption ? `${from}${body.caption}` : from.trim();
    if (kind === 'image') return sock.sendMessage(chat, { image: buffer, caption, mentions: mention });
    if (kind === 'video') return sock.sendMessage(chat, { video: buffer, caption, mentions: mention });
    if (kind === 'audio') return sock.sendMessage(chat, { audio: buffer, mimetype: body.mimetype || 'audio/ogg; codecs=opus', ptt: !!body.ptt });
    if (kind === 'sticker') return sock.sendMessage(chat, { sticker: buffer });
    return sock.sendMessage(chat, { document: buffer, fileName: body.fileName || 'quoted-file', mimetype: body.mimetype || 'application/octet-stream', caption, mentions: mention });
}

function unwrap(message) {
    for (const key of ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'documentWithCaptionMessage']) {
        if (message?.[key]?.message) return unwrap(message[key].message);
    }
    return message?.message || message;
}

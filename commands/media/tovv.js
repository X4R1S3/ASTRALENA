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


'use strict';

const { downloadContentFromMessage } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');

const TIMEOUT_MS = 30_000;

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
}

function downloadWithTimeout(node, type) {
    return new Promise(async (resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Media download timed out')), TIMEOUT_MS);
        try {
            const stream = await downloadContentFromMessage(node, type);
            const buf = await streamToBuffer(stream);
            clearTimeout(t);
            resolve(buf);
        } catch (e) { clearTimeout(t); reject(e); }
    });
}

function resolveMedia(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo
             || msg.message?.imageMessage?.contextInfo
             || msg.message?.videoMessage?.contextInfo
             || msg.message?.audioMessage?.contextInfo
             || null;
    const quoted = ctx?.quotedMessage || null;

    const sources = [
        quoted,
        msg.message,
        quoted?.viewOnceMessage?.message,
        quoted?.viewOnceMessageV2?.message,
        quoted?.viewOnceMessageV2Extension?.message,
        quoted?.ephemeralMessage?.message,
        msg.message?.viewOnceMessage?.message,
        msg.message?.viewOnceMessageV2?.message,
        msg.message?.ephemeralMessage?.message,
    ].filter(Boolean);

    for (const src of sources) {
        if (src.imageMessage) return { type: 'image', node: src.imageMessage };
        if (src.videoMessage) return { type: 'video', node: src.videoMessage };
        if (src.audioMessage) return { type: 'audio', node: src.audioMessage };
    }
    return null;
}

module.exports = {
    name:        'tovv',
    aliases:     ['vv', 'viewonce', 'tovo'],
    description: 'Re-send an image / video / voice note as a view-once message',
    usage:       '.tovv (reply to media)',
    category:    'media',
    reactions:   { start: '🎾' },

    async execute(bot, m, args) {
        const found = resolveMedia(m);

        if (!found) {
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            return m.reply('*View-Once*\nReply to or attach an image, video, or voice note with .tovv to resend it as view-once.');
        }

        const { type, node } = found;
        const caption = args.join(' ').trim();

        let buf;
        try {
            buf = await downloadWithTimeout(node, type);
            if (!buf || buf.length < 100) throw new Error('empty media buffer');
        } catch (e) {
            console.error('[tovv:download]', e.message);
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            return m.reply('Could not download that media: ' + e.message);
        }

        try {
            const payload = { viewOnce: true };
            if (type === 'image') {
                payload.image    = buf;
                payload.mimetype = node.mimetype || 'image/jpeg';
                if (caption) payload.caption = caption;
            } else if (type === 'video') {
                payload.video    = buf;
                payload.mimetype = node.mimetype || 'video/mp4';
                if (caption) payload.caption = caption;
            } else {
                payload.audio    = buf;
                payload.mimetype = node.mimetype || 'audio/ogg; codecs=opus';
                payload.ptt      = node.ptt !== false;
            }

            await bot.sendMessage(m.chat, payload, { quoted: m });
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
        } catch (e) {
            console.error('[tovv:send]', e.message);
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            return m.reply('Failed to send view-once: ' + e.message);
        }
    },
};

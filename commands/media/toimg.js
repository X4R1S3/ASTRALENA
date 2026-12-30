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
const { exec }  = require('child_process');
const fs        = require('fs');
const os        = require('os');
const path      = require('path');
const crypto    = require('crypto');
const { CAPTION } = require('../../lib/captionEngine');

const TIMEOUT_MS = 30000;

function tmp(ext) {
    return path.join(os.tmpdir(), `toimg-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
}

function run(cmd, ms = 30000) {
    return new Promise((resolve, reject) => {
        exec(cmd, { timeout: ms, maxBuffer: 10 * 1024 * 1024 }, (err, _so, se) =>
            err ? reject(new Error(se || err.message)) : resolve()
        );
    });
}

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
}

function downloadSticker(stickerMsg) {
    return new Promise(async (resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Sticker download timed out')), TIMEOUT_MS);
        try {
            const stream = await downloadContentFromMessage(stickerMsg, 'sticker');
            const buf = await streamToBuffer(stream);
            clearTimeout(t);
            resolve(buf);
        } catch (e) { clearTimeout(t); reject(e); }
    });
}

async function webpToJpeg(webpBuf) {
    try {
        const sharp = require('sharp');
        return await sharp(webpBuf)
            .flatten({ background: { r: 255, g: 255, b: 255 } })
            .jpeg({ quality: 92 })
            .toBuffer();
    } catch (_) {   }

    const inP  = tmp('.webp');
    const outP = tmp('.jpg');
    fs.writeFileSync(inP, webpBuf);
    try {
        await run(`ffmpeg -y -i "${inP}" -frames:v 1 -q:v 2 "${outP}"`);
        return fs.readFileSync(outP);
    } finally {
        fs.unlinkSync(inP); try { fs.unlinkSync(outP); } catch (_) {}
    }
}

async function webpToMp4(webpBuf) {
    const inP  = tmp('.webp');
    const outP = tmp('.mp4');
    fs.writeFileSync(inP, webpBuf);
    try {
        await run(
            `ffmpeg -y -i "${inP}" -movflags +faststart ` +
            `-vf "fps=15,scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p" ` +
            `-c:v libx264 -pix_fmt yuv420p -preset veryfast -crf 23 -an "${outP}"`,
            45000
        );
        return fs.readFileSync(outP);
    } finally {
        fs.unlinkSync(inP); try { fs.unlinkSync(outP); } catch (_) {}
    }
}

function isAnimatedWebp(buf) {
    if (!buf || buf.length < 30) return false;
    const head = buf.subarray(0, Math.min(buf.length, 4096)).toString('binary');
    return head.indexOf('ANIM') !== -1 || head.indexOf('ANMF') !== -1;
}

module.exports = {
    name: 'toimg',
    aliases: ['stickertoimg', 's2i', 's2img', 'tophoto'],
    description: 'Convert a sticker back to image (or video for animated stickers)',
    category: 'media',
    reactions: { start: '🏀' },

    async execute(bot, m, args) {
        const ctx = m.message?.extendedTextMessage?.contextInfo
                 || m.message?.imageMessage?.contextInfo
                 || m.message?.videoMessage?.contextInfo
                 || null;
        const quoted = ctx?.quotedMessage;
        const stickerMsg = quoted?.stickerMessage;

        if (!stickerMsg) {
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            return m.reply(
                `*Sticker → Image / Video*\n\n` +
                `Reply to a sticker with .toimg\n` +
                `• Static stickers come back as an image\n` +
                `• Animated stickers come back as a short video`
            );
        }

        let webpBuf;
        try {
            webpBuf = await downloadSticker(stickerMsg);
            if (!webpBuf?.length) throw new Error('empty buffer');
        } catch (e) {
            console.error('[toimg:download]', e.message);
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            return m.reply('Could not download that sticker. Try forwarding it once and retry.');
        }

        const isAnimated =
            !!(stickerMsg.isAnimated || stickerMsg.isAvatar || stickerMsg.isLottie)
            || isAnimatedWebp(webpBuf);

        if (isAnimated) {
            try {
                const mp4 = await webpToMp4(webpBuf);
                await bot.sendMessage(m.chat, {
                    video: mp4,
                    mimetype: 'video/mp4',
                    caption: '*Animated sticker → video*',
                    gifPlayback: true,
                }, { quoted: m });
                await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
                return;
            } catch (e) {
                console.error('[toimg:mp4]', e.message);
                try {
                    await bot.sendMessage(m.chat, {
                        document: webpBuf,
                        mimetype: 'image/webp',
                        fileName: 'sticker.webp',
                        caption: 'ffmpeg unavailable — sent as raw animated WebP.',
                    }, { quoted: m });
                    await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
                } catch (_) {
                    await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
                    await m.reply('Failed to convert animated sticker.');
                }
                return;
            }
        }

        try {
            const jpeg = await webpToJpeg(webpBuf);
            await bot.sendMessage(m.chat, {
                image: jpeg,
                caption: '*Sticker → image*',
            }, { quoted: m });
            await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
        } catch (e) {
            console.error('[toimg:jpeg]', e.message);
            try {
                await bot.sendMessage(m.chat, {
                    image: webpBuf,
                    caption: '*Sticker → image* (raw)',
                }, { quoted: m });
                await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
            } catch (_) {
                await bot.sendMessage(m.chat, { react: { text: '', key: m.key } }).catch(() => {});
                await m.reply('Failed to convert sticker to image.');
            }
        }
    },
};

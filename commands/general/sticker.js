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

const { downloadContentFromMessage, getContentType } = require('../../lib/baileys');
const { imageToWebp, videoToWebp, addExif } = require('../../library/exif');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'sticker',
    aliases: ['s'],
    category: 'general',
    reactions: { start: '🍊' },
    description: 'Convert image/video/GIF to sticker',

    async execute(bot, m, args) {
        const packname = bot.config.STICKER_PACKNAME || 'ASTRALENA AI';
        const author   = bot.config.STICKER_AUTHOR   || 'ASTRALENA';

        let mediaMsg  = null;
        let mediaType = null;

        const ctx       = m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctx?.quotedMessage;

        if (quotedMsg) {
            let resolved = quotedMsg;
            for (const vt of ['viewOnceMessage','viewOnceMessageV2','viewOnceMessageV2Extension']) {
                if (quotedMsg[vt]) { resolved = quotedMsg[vt]?.message || quotedMsg[vt]; break; }
            }
            mediaType = getContentType(resolved);
            mediaMsg  = resolved?.[mediaType];
        } else if (['imageMessage','videoMessage','stickerMessage'].includes(m.type)) {
            mediaType = m.type;
            mediaMsg  = m.msg;
        }

        if (!mediaMsg || !mediaType) {
            return await m.reply(
`STICKER MAKER

Send or reply to an image, video, GIF or sticker with ${bot.prefix}sticker

Pack: ${packname}
Author: ${author}

Change:
${bot.prefix}setvar STICKER_PACKNAME=your pack name
${bot.prefix}setvar STICKER_AUTHOR=your name`
            );
        }

        try {
            const cat = mediaType === 'imageMessage'   ? 'image'
                      : mediaType === 'videoMessage'   ? 'video'
                      : mediaType === 'stickerMessage' ? 'sticker'
                      : 'image';

            const stream = await downloadContentFromMessage(mediaMsg, cat);
            const chunks = [];
            for await (const chunk of stream) chunks.push(chunk);
            const buffer = Buffer.concat(chunks);

            if (!buffer.length) return await m.reply('Download failed. Try again.');

            let stickerBuf;

            if (mediaType === 'stickerMessage') {
                stickerBuf = await addExif(buffer, packname, author, ['']);
            } else if (mediaType === 'imageMessage') {
                stickerBuf = await addExif(await imageToWebp(buffer), packname, author, ['']);
            } else if (mediaType === 'videoMessage') {
                stickerBuf = await addExif(await videoToWebp(buffer), packname, author, ['']);
            }

            await bot.sock.sendMessage(m.chat, { sticker: stickerBuf });

        } catch (err) {
            console.error('sticker error:', err);
            await m.reply('Failed: ' + err.message);
        }
    }
};

function injectStickerExif(webpBuf, packname, author) {
    if (!webpBuf || webpBuf.length < 12) return webpBuf;
    if (webpBuf.slice(0, 4).toString('ascii') !== 'RIFF') return webpBuf;
    if (webpBuf.slice(8, 12).toString('ascii') !== 'WEBP') return webpBuf;

    const json = JSON.stringify({
        'sticker-pack-id':        `com.astralenaai.${Date.now()}`,
        'sticker-pack-name':      packname,
        'sticker-pack-publisher': author,
        'android-app-store-link': '',
        'ios-app-store-link':     '',
        'emojis':                 ['🤖'],
        'is-avatar-sticker':      0
    });
    const jsonBuf = Buffer.from(json, 'utf8');

    const ifdEntryCount  = 1;
    const ifdEntrySize   = 12;
    const ifdOffset      = 8;
    const valueOffset    = ifdOffset + 2 + (ifdEntryCount * ifdEntrySize) + 4;

    const tiffHeader = Buffer.alloc(8);
    tiffHeader.writeUInt16LE(0x4949, 0);
    tiffHeader.writeUInt16LE(0x002A, 2);
    tiffHeader.writeUInt32LE(ifdOffset, 4);

    const ifdCountBuf = Buffer.alloc(2);
    ifdCountBuf.writeUInt16LE(ifdEntryCount, 0);

    const ifdEntry = Buffer.alloc(12);
    ifdEntry.writeUInt16LE(0x8741, 0);
    ifdEntry.writeUInt16LE(7,      2);
    ifdEntry.writeUInt32LE(jsonBuf.length, 4);
    ifdEntry.writeUInt32LE(valueOffset, 8);

    const nextIFD = Buffer.alloc(4);

    const exifData = Buffer.concat([tiffHeader, ifdCountBuf, ifdEntry, nextIFD, jsonBuf]);

    const paddedExif = exifData.length % 2 === 0
        ? exifData
        : Buffer.concat([exifData, Buffer.alloc(1)]);

    const chunkId   = Buffer.from('EXIF');
    const chunkSize = Buffer.alloc(4);
    chunkSize.writeUInt32LE(exifData.length, 0);
    const exifChunk = Buffer.concat([chunkId, chunkSize, paddedExif]);

    const origRiffSize = webpBuf.readUInt32LE(4);
    const newSizeBuf   = Buffer.alloc(4);
    newSizeBuf.writeUInt32LE(origRiffSize + exifChunk.length, 0);

    return Buffer.concat([
        webpBuf.slice(0, 4),
        newSizeBuf,
        webpBuf.slice(8),
        exifChunk
    ]);
}

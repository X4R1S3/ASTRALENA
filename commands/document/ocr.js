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


const axios = require('axios');
const FormData = require('form-data');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'scan',
    aliases: ['ocr', 'read'],
    category: 'documents',
    reactions: { start: '🦊' },
    description: 'Extract text from an image (OCR).',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const quoted = m.quoted;

        const isImage = quoted && (
            quoted.mtype === 'imageMessage' ||
            quoted.type === 'image' ||
            quoted.mimetype?.startsWith('image/')
        );

        if (!isImage) {
            return await m.reply(`❌ Please reply to an image.\nUsage: Reply to photo with *${prefix}scan*`);
        }

        try {
            await m.reply('🔍 Scanning image for text...');

            const buffer = await quoted.download();
            if (!buffer) return await m.reply('❌ Failed to download the image.');

            const form = new FormData();
            form.append('apikey', 'K82707468388957'); 
            form.append('language', 'eng');
            form.append('isOverlayRequired', 'false');
            form.append('file', buffer, { filename: 'scan.jpg' });

            const res = await axios.post(
                'https://api.ocr.space/parse/image',
                form,
                { headers: form.getHeaders(), timeout: 120000 }
            );

            const data = res.data;

            if (!data?.ParsedResults?.[0]?.ParsedText) {
                return await m.reply('❌ No text detected in the image.');
            }

            const text = data.ParsedResults[0].ParsedText.trim();

            if (!text) return await m.reply('❌ No readable text found.');

            await bot.sendMessage(
                m.chat,
                {
                    text: `*🔍 OCR RESULT*\n\n${text}`
                },
                { quoted: m }
            );

        } catch (err) {
            console.error('[SCAN ERROR]', err.message);
            await m.reply('❌ OCR scan failed. The API might be down or the image file size might be too large.');
        }
    }
};

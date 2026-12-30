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

const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'doc',
    aliases: ['document', 'todoc', 'senddoc'],
    category: 'documents',
    reactions: { start: '🐶' },
    description: 'Convert replied media to a document with a custom name.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const quoted = m.quoted;

        if (!quoted) {
            return await m.reply(`Usage: Reply to any media (image, video, audio) with *${prefix}doc [filename]*`);
        }

        const mime = quoted.mimetype || '';
        if (!mime) {
            return await m.reply('❌ No media found in the replied message.');
        }

        let fileName = args.join(' ').trim() || 'converted_file';
        
        let ext = 'file';
        if (mime.includes('image/webp')) ext = 'webp';
        else if (mime.includes('image/')) ext = 'jpg';
        else if (mime.includes('video/')) ext = 'mp4';
        else if (mime.includes('audio/')) ext = 'mp3';
        else if (mime.includes('pdf')) ext = 'pdf';

        if (!fileName.toLowerCase().endsWith(`.${ext}`)) {
            fileName += `.${ext}`;
        }

        try {
            await m.reply('📄 Preparing document...');

            const buffer = await quoted.download();
            if (!buffer || buffer.length < 100) {
                return await m.reply('❌ Failed to download media.');
            }

            await bot.sendMessage(m.chat, {
                document: buffer,
                mimetype: mime,
                fileName: fileName,
                caption: `*📄 DOCUMENT CONVERTED*\n\n*Filename:* ${fileName}`
            }, { quoted: m });

        } catch (e) {
            console.error('[DOC ERROR]', e.message);
            await m.reply('❌ Failed to send as document. Please try again.');
        }
    }
};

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
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'html2img',
    aliases: ['h2i', 'htmltoimg'],
    category: 'converter',
    reactions: { start: '🐹' },
    description: 'Convert HTML code to an image.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        let html = args.join(' ').trim();

        if (!html && m.quoted) {
            html = (m.quoted.text || m.quoted.caption || m.quoted.body || '').trim();
        }

        if (!html) {
            return await m.reply(`Usage: ${prefix}html2img <html>\nOr reply to HTML code with: ${prefix}html2img`);
        }

        try {
            await m.reply('📄 Converting HTML to image...');

            const res = await axios.get(`https://apis.prexzyvilla.site/tools/html2img?html=${encodeURIComponent(html)}`, {
                responseType: 'arraybuffer'
            });

            const buffer = Buffer.from(res.data);

            await bot.sendMessage(m.chat, {
                image: buffer,
                caption: `*📄 HTML TO IMAGE CONVERTED*`
            }, { quoted: m });

        } catch (err) {
            console.error('[HTML2IMG ERROR]', err.message);
            await m.reply('❌ Failed to convert HTML to image. The API might be down or the HTML code might be invalid.');
        }
    }
};

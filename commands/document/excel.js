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


const fs = require('fs');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');


module.exports = {
    name: 'excel',
    aliases: ['xls', 'xlsx', 'spreadsheet'],
    category: 'documents',
    reactions: { start: '🐱' },
    description: 'Generate a simple Excel file from text input.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const input = args.join(' ').trim();
        
        if (!input) {
            return await m.reply(`Usage: ${prefix}excel Title | col1,col2 | val1,val2\nExample: ${prefix}excel MySheet | Name,Age | John,25 | Jane,30`);
        }

        const parts = input.split('|').map(p => p.trim());
        if (parts.length < 2) {
            return await m.reply(`❌ Please provide a title and at least one data row.\nExample: ${prefix}excel MySheet | Name,Age | John,25`);
        }

        const title = parts[0];
        const rows = parts.slice(1);

        let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8"></head>
        <body><table border="1"><caption>${title}</caption>`;

        rows.forEach((row, i) => {
            const tag = i === 0 ? 'th' : 'td';
            const cols = row.split(',').map(c => `<${tag}>${c.trim()}</${tag}>`).join('');
            html += `<tr>${cols}</tr>`;
        });

        html += '</table></body></html>';

        try {
            await m.reply('📊 Generating Excel file...');

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const safeTitle = title.replace(/[^a-zA-Z0-9]/g, '_');
            const filePath = path.join(tempDir, `${safeTitle}_${Date.now()}.xls`);
            
            fs.writeFileSync(filePath, html);

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(filePath),
                fileName: `${safeTitle}.xls`,
                mimetype: 'application/vnd.ms-excel',
                caption: `*📊 EXCEL FILE GENERATED*\n\n*Title:* ${title}`
            }, { quoted: m });

            fs.unlinkSync(filePath);

        } catch (err) {
            console.error('[EXCEL ERROR]', err.message);
            await m.reply('❌ Failed to generate the Excel file. Please try again later.');
        }
    }
};

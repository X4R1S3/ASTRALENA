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

const MIME = {
    '.js': 'application/javascript', 
    '.json': 'application/json',
    '.txt': 'text/plain', 
    '.md': 'text/markdown', 
    '.log': 'text/plain',
    '.sh': 'text/x-sh', 
    '.env': 'text/plain', 
    '.ts': 'application/typescript',
};

module.exports = {
    name: 'getfile',
    aliases: ['file', 'fetchfile'],
    category: 'tools',
    reactions: { start: '😻' },
    description: 'Fetch a file from the server or list a directory.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const filePath = args.join(' ').trim();

        if (!filePath) {
            return await m.reply(`Usage: ${prefix}getfile <path>\nExample: ${prefix}getfile temp\nExample: ${prefix}getfile package.json`);
        }

        try {
            const root = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');
            const target = path.resolve(root, filePath);

            if (!target.startsWith(root)) {
                return await m.reply('❌ Access denied: Cannot access files outside the bot directory.');
            }

            if (!fs.existsSync(target)) {
                return await m.reply(`❌ Not found: \`${filePath}\``);
            }

            const stat = fs.statSync(target);

            if (stat.isDirectory()) {
                const items = fs.readdirSync(target);
                let text = `*📁 Directory:* ${filePath || '/'}\n\n`;
                
                if (items.length === 0) {
                    text += '_Empty directory._';
                } else {
                    items.forEach(item => {
                        const isDir = fs.statSync(path.join(target, item)).isDirectory();
                        text += `${isDir ? '📁' : '📄'} ${item}\n`;
                    });
                }
                return await m.reply(text.trim());
            }

            if (stat.size > 10 * 1024 * 1024) {
                return await m.reply('❌ File is too large to send (Max limit: 10MB).');
            }

            await m.reply('📄 Fetching file...');

            const ext = path.extname(target).toLowerCase();
            const mime = MIME[ext] || 'application/octet-stream';
            const fileSizeKB = (stat.size / 1024).toFixed(2);

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(target),
                fileName: path.basename(target),
                mimetype: mime,
                caption: `*📄 FILE DEPLOYED*\n\n*Name:* ${path.basename(target)}\n*Size:* ${fileSizeKB} KB`
            }, { quoted: m });

        } catch (error) {
            console.error('[GETFILE ERROR]', error.message);
            await m.reply('❌ Failed to fetch the file or directory. Ensure you have the correct permissions.');
        }
    }
};
              

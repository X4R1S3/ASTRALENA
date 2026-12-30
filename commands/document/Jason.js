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
    name: 'json',
    aliases: ['jsong', 'jsonformat', 'jsonfile'],
    category: 'documents',
    reactions: { start: '😼' },
    description: 'Create or format a JSON file from key:value pairs or raw JSON.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        let text = args.join(' ').trim();

        if (!text && m.quoted) {
            text = (m.quoted.text || m.quoted.caption || m.quoted.body || '').trim();
        }

        if (!text) {
            return await m.reply(`Usage: ${prefix}json key:value key2:value2\nExample: ${prefix}json name:John age:25 city:Lagos\nOr reply to raw JSON text with: ${prefix}json`);
        }

        let jsonContent = '';

        try {
            const parsed = JSON.parse(text);
            jsonContent = JSON.stringify(parsed, null, 2);
        } catch (e) {
            const obj = {};
            const pairs = text.match(/(\w+):("[^"]*"|\S+)/g);
            
            if (!pairs) {
                return await m.reply('❌ Invalid format. Please provide valid raw JSON or `key:value` pairs.\nExample: name:John age:25');
            }

            pairs.forEach(pair => {
                const [key, ...val] = pair.split(':');
                let value = val.join(':');
                
                if (/^-?\d+$/.test(value)) value = parseInt(value, 10);
                else if (/^-?\d+\.\d+$/.test(value)) value = parseFloat(value);
                else if (value.toLowerCase() === 'true') value = true;
                else if (value.toLowerCase() === 'false') value = false;
                else if (value.toLowerCase() === 'null') value = null;
                else value = value.replace(/^"|"$/g, '');
                
                obj[key] = value;
            });

            jsonContent = JSON.stringify(obj, null, 2);
        }

        try {
            await m.reply('📄 Generating JSON file...');

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const fileName = `data_${Date.now()}.json`;
            const filePath = path.join(tempDir, fileName);
            
            fs.writeFileSync(filePath, jsonContent);

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(filePath),
                fileName: 'data.json',
                mimetype: 'application/json',
                caption: '*📄 JSON FILE GENERATED*'
            }, { quoted: m });

            fs.unlinkSync(filePath);

        } catch (err) {
            console.error('[JSON ERROR]', err.message);
            await m.reply('❌ Failed to generate the JSON file. Please try again later.');
        }
    }
};

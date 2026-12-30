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
    name: 'xml',
    aliases: ['xmlgen', 'xmlfile'],
    category: 'documents',
    reactions: { start: '🦁' },
    description: 'Generate an XML file from key:value pairs or raw XML.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        let input = args.join(' ').trim();

        if (!input && m.quoted) {
            input = (m.quoted.text || m.quoted.caption || m.quoted.body || '').trim();
        }

        if (!input) {
            return await m.reply(`Usage: ${prefix}xml rootname | key:value | key2:value2\nExample: ${prefix}xml User | name:John | age:25\nOr reply to raw XML code with: ${prefix}xml`);
        }

        let xmlContent = '';
        let fileName = 'data';

        if (input.startsWith('<') && input.endsWith('>')) {
            xmlContent = input;
            fileName = 'raw_data';
        } else {
            const parts = input.split('|').map(p => p.trim());
            const rootName = parts[0].replace(/[^a-zA-Z0-9_]/g, '') || 'root';
            fileName = rootName;
            
            const dataParts = parts.slice(1);

            if (dataParts.length === 0) {
                return await m.reply(`❌ Please provide at least one key:value pair.\nExample: ${prefix}xml Settings | theme:dark`);
            }

            xmlContent = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n`;
            
            dataParts.forEach(pair => {
                const splitIndex = pair.indexOf(':');
                if (splitIndex !== -1) {
                    const key = pair.substring(0, splitIndex).trim().replace(/[^a-zA-Z0-9_]/g, '');
                    const value = pair.substring(splitIndex + 1).trim()
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;');
                        
                    if (key) {
                        xmlContent += `  <${key}>${value}</${key}>\n`;
                    }
                }
            });
            
            xmlContent += `</${rootName}>`;
        }

        try {
            await m.reply('📄 Generating XML file...');

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const filePath = path.join(tempDir, `${fileName}_${Date.now()}.xml`);
            fs.writeFileSync(filePath, xmlContent);

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(filePath),
                fileName: `${fileName}.xml`,
                mimetype: 'application/xml',
                caption: '*📄 XML FILE GENERATED*'
            }, { quoted: m });

            fs.unlinkSync(filePath);

        } catch (err) {
            console.error('[XML ERROR]', err.message);
            await m.reply('❌ Failed to generate the XML file. Please try again later.');
        }
    }
};

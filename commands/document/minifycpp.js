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
    name: 'comcpp',
    aliases: ['comc++', 'compresscpp', 'minifycpp'],
    category: 'tools',
    reactions: { start: '🐰' },
    description: 'Create a C++ file from raw code (reply to a .cpp document or text message).',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        
        let customFileName = args[0]?.trim();
        if (customFileName && !customFileName.endsWith('.cpp')) customFileName += '.cpp';

        const quoted = m.quoted;
        let code = '';
        let sourceFileName = 'code.cpp';
        let isDocument = false;

        if (quoted) {
            const mtype = quoted.mtype || quoted.type || '';
            
            if (mtype === 'documentMessage' && quoted.fileName?.endsWith('.cpp')) {
                isDocument = true;
                sourceFileName = quoted.fileName;
                try {
                    const buffer = await quoted.download();
                    if (!buffer || buffer.length === 0) return await m.reply('❌ Failed to download file.');
                    code = buffer.toString('utf8');
                } catch (err) {
                    return await m.reply('❌ Failed to read document.');
                }
            }
            else if (mtype === 'conversation' || mtype === 'extendedTextMessage' || quoted.text) {
                code = quoted.text || quoted.body || '';
                if (!code.trim()) return await m.reply('❌ No C++ code found in the replied message.');
            } else {
                return await m.reply('❌ Please reply to a .cpp document or a text message containing C++ code.');
            }
        } else {
            if (!customFileName) {
                return await m.reply(`Usage: ${prefix}comcpp <filename.cpp> <code>\nOr reply to code with: ${prefix}comcpp <filename.cpp>`);
            }
            
            code = args.slice(1).join(' ').trim();
            if (!code) return await m.reply('❌ No code provided after the filename.');
        }

        let finalFileName = customFileName || (isDocument ? sourceFileName : 'main.cpp');
        if (!finalFileName.endsWith('.cpp')) finalFileName += '.cpp';

        if (!code.trim()) return await m.reply('❌ No code to package.');

        try {
            await m.reply('📄 Packaging C++ file...');

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const outPath = path.join(tempDir, finalFileName);
            fs.writeFileSync(outPath, code, 'utf8');

            const stats = fs.statSync(outPath);
            const sizeKB = (stats.size / 1024).toFixed(2);

            const caption = 
                `*📄 C++ FILE CREATED*\n\n` +
                `*Filename:* ${finalFileName}\n` +
                `*Size:* ${stats.size} bytes (${sizeKB} KB)`;

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(outPath),
                fileName: finalFileName,
                mimetype: 'text/x-c++src',
                caption: caption
            }, { quoted: m });

            fs.unlinkSync(outPath);

        } catch (err) {
            console.error('[COMCPP ERROR]', err.message);
            await m.reply('❌ Failed to create C++ file. Please try again later.');
        }
    }
};
                  

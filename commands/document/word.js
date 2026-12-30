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


const { Packer, Document, Paragraph, TextRun } = require('docx');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'word',
    aliases: ['docx', 'toword', 'text2docx'],
    category: 'documents',
    reactions: { start: '🐯' },
    description: 'Convert text to a .docx document.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        let text = args.join(' ').trim();

        if (!text && m.quoted) {
            text = (m.quoted.text || m.quoted.caption || m.quoted.body || '').trim();
        }

        if (!text) {
            return await m.reply(`Usage: ${prefix}word <text>\nOr reply to text with: ${prefix}word`);
        }

        if (text.length > 15000) {
            text = text.substring(0, 14997) + '...';
        }

        try {
            await m.reply('📄 Creating Word document...');

            const paragraphs = text.split('\n').map(line => {
                return new Paragraph({
                    children: [
                        new TextRun({
                            text: line || ' ',
                            size: 24,
                            font: 'Arial'
                        })
                    ]
                });
            });

            const doc = new Document({
                sections: [{
                    properties: {},
                    children: paragraphs
                }]
            });

            const buffer = await Packer.toBuffer(doc);
            const fileName = `document_${Date.now()}.docx`;

            await bot.sendMessage(m.chat, {
                document: buffer,
                mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                fileName: fileName,
                caption: `*📄 WORD DOCUMENT CREATED*\n\n*Text length:* ${text.length} characters`
            }, { quoted: m });

        } catch (err) {
            console.error('[WORD ERROR]', err.message);
            await m.reply('❌ Failed to create the .docx document. Please try again later.');
        }
    }
};

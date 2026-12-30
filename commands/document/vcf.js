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
    name: 'vcf',
    aliases: ['contact', 'savecontact'],
    category: 'documents',
    reactions: { start: '🐨' },
    description: 'Generate a contact card (.vcf file).',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const input = args.join(' ').trim();
        
        if (!input) {
            return await m.reply(`Usage: ${prefix}vcf Name | Phone | Email | Org\nExample: ${prefix}vcf John Doe | 2348012345678 | john@email.com | Company Inc`);
        }

        const parts = input.split('|').map(p => p.trim());
        const name = parts[0] || 'Unknown Contact';
        const phone = parts[1] || '';
        const email = parts[2] || '';
        const org = parts[3] || '';

        try {
            await m.reply('📇 Generating contact card...');

            let vcf = 'BEGIN:VCARD\nVERSION:3.0\n';
            vcf += `FN:${name}\n`;
            
            if (phone) {
                const cleanPhone = phone.replace(/[^0-9]/g, '');
                vcf += `TEL;type=CELL;type=VOICE;waid=${cleanPhone}:${phone}\n`;
            }
            
            if (email) vcf += `EMAIL:${email}\n`;
            if (org) vcf += `ORG:${org}\n`;
            vcf += 'END:VCARD';

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const safeName = name.replace(/[^a-zA-Z0-9]/g, '_') || 'contact';
            const filePath = path.join(tempDir, `${safeName}_${Date.now()}.vcf`);
            
            fs.writeFileSync(filePath, vcf);

            const caption = 
                `*📇 CONTACT CARD GENERATED*\n\n` +
                `*Name:* ${name}\n` +
                (phone ? `*Phone:* ${phone}\n` : '') +
                (email ? `*Email:* ${email}\n` : '') +
                (org ? `*Organization:* ${org}` : '');

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(filePath),
                fileName: `${safeName}.vcf`,
                mimetype: 'text/vcard',
                caption: caption.trim()
            }, { quoted: m });

            fs.unlinkSync(filePath);

        } catch (err) {
            console.error('[VCF ERROR]', err.message);
            await m.reply('❌ Failed to generate the contact card. Please try again later.');
        }
    }
};

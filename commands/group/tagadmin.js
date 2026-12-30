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
    name: 'tagadmin',
    aliases: ['admins'],
    category: 'group',
    reactions: { start: '⚾' },
    description: 'Tag all group admins.',
    usage: '.tagadmin <message>',
    groupOnly: true,

    async execute(bot, m, args) {
        try {
            const meta = await bot.sock.groupMetadata(m.chat);
            const admins = meta.participants.filter(p => p.admin).map(p => p.id || p.jid || p.phoneNumber).filter(Boolean);
            const message = args.join(' ').trim() || 'Calling all admins';

            let text = `❴ 𝌆 *TAGADMIN* 𝌆 ❵\n*Message:* ${message}\n*Caller:* @${String(m.sender).split('@')[0]}\n\n`;
            
            meta.participants.filter(p => p.admin).forEach((p, i) => {
                const id = p.id || p.jid || p.phoneNumber;
                if (id) text += `⎔  ${i + 1}. @${String(id).split('@')[0]}\n`;
            });

            await bot.sock.sendMessage(m.chat, { text, mentions: [...new Set([m.sender, ...admins])] });
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

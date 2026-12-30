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
    name: 'hidetag',
    aliases: ['htag', 'silenttag'],
    category: 'group',
    reactions: { start: '🥥' },
    description: 'Tag everyone without listing names.',
    usage: '.hidetag <message>',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        try {
            const meta = await bot.sock.groupMetadata(m.chat);
            const participants = meta.participants.map(p => p.id || p.jid || p.phoneNumber).filter(Boolean);
            const text = args.join(' ') || 'Attention everyone';

            await bot.sendMessage(m.chat, { text, mentions: participants });
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

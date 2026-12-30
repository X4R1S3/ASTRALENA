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
    name: 'gdesc',
    aliases: ['setdescription'],
    category: 'group',
    reactions: { start: '🍒' },
    description: 'Set the group description.',
    usage: '.gdesc <text>',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const text = args.join(' ').trim();
        if (!text) return m.reply(`Usage: ${bot.prefix}gdesc <text>`);

        try {
            await bot.sock.groupUpdateDescription(m.chat, text);
            await m.reply('Group description updated.');
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

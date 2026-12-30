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
    name: 'gcname',
    aliases: ['setgcname'],
    category: 'group',
    reactions: { start: '🥝' },
    description: 'Set the group name.',
    usage: '.gcname <new name>',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const newName = args.join(' ').trim();
        if (!newName) return m.reply(`Usage: ${bot.prefix}gcname <new name>`);

        try {
            await bot.sock.groupUpdateSubject(m.chat, newName);
            await m.reply('Group name updated.');
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

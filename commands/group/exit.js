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
    name: 'exit',
    aliases: ['leavegc'],
    category: 'group',
    reactions: { start: '🍉' },
    description: 'Leave the current group.',
    groupOnly: true,
    ownerOnly: true,

    async execute(bot, m) {
        try {
            await m.reply('Leaving group.');
            await bot.sock.groupLeave(m.chat);
        } catch (err) {
            await m.reply(`Failed to leave: ${err.message}`);
        }
    },
};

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
    name: 'unlockgc',
    aliases: ['unlockgroup', 'gcunlock'],
    category: 'group',
    reactions: { start: '🏆' },
    description: 'Allow all members to edit group info again.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            await bot.sock.groupSettingUpdate(m.chat, 'unlocked');
            await m.reply('Group unlocked — all members can manage it again.');
        } catch (err) {
            const msg = err.message?.includes('not-authorized')
                ? "I need to be an admin first."
                : err.message;
            await m.reply(`Failed: ${msg}`);
        }
    },
};

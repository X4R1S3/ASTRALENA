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
    name: 'delgpp',
    aliases: ['removegpp', 'deletegpp', 'rmgpp', 'removepfp'],
    category: 'group',
    reactions: { start: '❄️' },
    description: "Remove the group's profile picture.",
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            await bot.sock.removeProfilePicture(m.chat);
            await m.reply('Group profile picture removed.');
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

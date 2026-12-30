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

const { getTarget } = require('../../lib/getTarget');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'kick',
    aliases: ['remove', 'k'],
    category: 'admin',
    reactions: { start: '👾' },
    description: 'Kick a user. Tag them or reply to their message.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m);
        if (!target) return await m.reply(`Tag a user or reply to their message.\nExample: ${bot.prefix}kick @user`);

        try {
            await bot.sock.groupParticipantsUpdate(m.chat, [target], 'remove');
            await bot.sendMessage(m.chat, {
                text: `_*✓ @${target.split('@')[0]} Kicked*_.`,
                mentions: [target]
            });
        } catch (err) {
            await m.reply(`❌ Failed to kick: ${err.message}`);
        }
    }
};

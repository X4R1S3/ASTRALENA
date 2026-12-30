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
    name: 'demote',
    aliases: ['unadmin', 'removeadmin'],
    category: 'admin',
    reactions: { start: '😈' },
    description: 'Demote an admin to member. Tag them or reply to their message.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m);
        if (!target) return await m.reply(`Tag a user or reply to their message.\nExample: ${bot.prefix}demote @user`);

        try {
            await bot.sock.groupParticipantsUpdate(m.chat, [target], 'demote');
            await bot.sendMessage(m.chat, {
                text: `_*✓ @${target.split('@')[0]} Demoted*_.`,
                mentions: [target]
            });
        } catch (err) {
            await m.reply(`❌ Failed to demote: ${err.message}`);
        }
    }
};

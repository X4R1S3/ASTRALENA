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
    name: 'allgroups',
    aliases: ['listgroups'],
    category: 'owner',
    reactions: { start: '💡' },
    description: 'List every group the bot is currently in.',
    ownerOnly: true,

    async execute(bot, m) {
        try {
            const groups = await bot.sock.groupFetchAllParticipating();
            const groupList = Object.values(groups);

            if (groupList.length === 0) return await m.reply('📭 Bot is not in any groups.');

            let text = `*📚 ALL GROUPS (${groupList.length})*\n\n`;
            groupList.forEach((group, index) => {
                text += `${index + 1}. *${group.subject}*\n   ID: ${group.id}\n   Members: ${group.participants.length}\n\n`;
            });

            await m.reply(text.length > 4000 ? `${text.slice(0, 3900)}\n\n...truncated` : text);
        } catch (err) {
            await m.reply(`Failed to fetch groups: ${err.message}`);
        }
    },
};

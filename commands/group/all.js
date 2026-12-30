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

const { canTag, sendGroupTag } = require('../../lib/groupTag');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'all',
    aliases: [],
    category: 'group',
    reactions: { start: '💧' },
    description: 'Tag everyone in the group like @all.',
    usage: '.all',
    groupOnly: true,

    async execute(bot, m) {
        try {
            if (!(await canTag(bot, m))) {
                return m.reply('❌ Only group admins, mods, or sudo users can use .all while the bot is private.');
            }
            await sendGroupTag(bot, m, 'all');
        } catch (error) {
            await m.reply(`❌ Failed to tag everyone: ${error.message}`);
        }
    },
};
          

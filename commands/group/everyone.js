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

const { canTag, quotedText, sendGroupTag } = require('../../lib/groupTag');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'everyone',
    aliases: [],
    category: 'group',
    reactions: { start: '🍋' },
    description: 'Tag everyone with your own word or the message you reply to.',
    usage: '.everyone <text>  (or reply to a message)',
    groupOnly: true,

    async execute(bot, m, args) {
        try {
            if (!(await canTag(bot, m))) {
                return m.reply('❌ Only group admins, mods, or sudo users can use .everyone while the bot is private.');
            }
            const text = (args || []).join(' ').trim() || quotedText(m);
            if (!text) return m.reply('Provide a message for the tag, or reply to a text message.\nExample: .everyone hi');
            await sendGroupTag(bot, m, text);
        } catch (error) {
            await m.reply(`❌ Failed to tag everyone: ${error.message}`);
        }
    },
};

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
    name: 'membertag',
    aliases: ['setmytag', 'bottag', 'memberlabel', 'setmemberlabel'],
    category: 'owner',
    reactions: { start: '🧁' },
    description: "Set the bot's own member tag/label in this group (max 30 chars).",
    groupOnly: true,
    ownerOnly: true,

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const label = (args || []).join(' ').trim();

        if (!label) {
            return m.reply(
                `Usage: ${prefix}membertag <label>\n\n` +
                `_Sets the bots member tag to a provided label._`
            );
        }

        if (label.length > 30) {
            return m.reply(`Label too long — max 30 characters (yours: ${label.length}).`);
        }

        try {
            await bot.sock.updateMemberLabel(m.chat, label);
            return m.reply(`*membertag set to:* ${label}`);
        } catch (err) {
            const msg = err.message?.includes('not-authorized')
                ? "I need to be an admin first."
                : err.message;
            return m.reply(`Failed: ${msg}`);
        }
    },
};

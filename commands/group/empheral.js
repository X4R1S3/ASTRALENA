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
    name: 'ephemeral',
    aliases: ['disappearing', 'toggleephemeral', 'settimer'],
    category: 'group',
    reactions: { start: '🍊' },
    description: 'Set the disappearing-messages timer for this group — e.g. .ephemeral 24hr, 7d, 90d, off.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const input = (args || []).join('').toLowerCase().trim();

        const usage =
            `Usage: ${prefix}ephemeral <time>\n\n` +
            `• ${prefix}ephemeral 24hr\n` +
            `• ${prefix}ephemeral 7d\n` +
            `• ${prefix}ephemeral 90d\n` +
            `• ${prefix}ephemeral off`;

        if (!input) return m.reply(usage);

        let seconds;
        if (input === 'off' || input === '0') {
            seconds = 0;
        } else {
            const match = input.match(/^(\d+)(h|hr|hrs|hour|hours|d|day|days|w|wk|week|weeks)$/);
            if (!match) return m.reply(usage);
            const n = parseInt(match[1], 10);
            const unit = match[2][0];
            const perUnit = unit === 'h' ? 3600 : unit === 'd' ? 86400 : 604800;
            seconds = n * perUnit;
            if (seconds <= 0) return m.reply(usage);
        }

        const label = seconds === 0 ? 'OFF'
            : seconds % 604800 === 0 ? `${seconds / 604800} week${seconds / 604800 === 1 ? '' : 's'}`
            : seconds % 86400 === 0 ? `${seconds / 86400} day${seconds / 86400 === 1 ? '' : 's'}`
            : `${seconds / 3600} hours`;

        try {
            await bot.sock.groupToggleEphemeral(m.chat, seconds);
            return m.reply(`⏳ *Disappearing messages:* ${label}`);
        } catch (err) {
            const msg = err.message?.includes('not-authorized')
                ? "I need to be an admin first."
                : err.message;
            return m.reply(`Failed: ${msg}`);
        }
    },
};

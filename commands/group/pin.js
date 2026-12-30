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

const { getQuoted } = require('../../lib/getQuoted');
const { CAPTION } = require('../../lib/captionEngine');

const activePins = new Map();

module.exports = {
    name: 'pin',
    aliases: ['msgpin', 'gmpin'],
    category: 'group',
    reactions: { start: '🍪' },
    description: 'Pin a replied message for a set duration.',
    usage: '.pin 24hr | 7d | 30d (reply to a message)',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const quoted = getQuoted(bot, m);
        if (!quoted) return m.reply(`Reply to a message.\nUsage: ${bot.prefix}pin 24hr`);

        const timeInput = (args[0] || '').toLowerCase();
        const durations = { '24hr': 86400, '7d': 604800, '30d': 2592000 };
        const labels = { '24hr': '24 hours', '7d': '7 days', '30d': '30 days' };

        if (!durations[timeInput]) {
            return m.reply(`Usage: ${bot.prefix}pin 24hr | 7d | 30d`);
        }

        const duration = durations[timeInput];
        const pinId = `${m.chat}-${quoted.key.id}`;

        try {
            await bot.sock.sendMessage(m.chat, { pin: quoted.key, type: 1, time: duration });

            activePins.set(pinId, { key: quoted.key, chat: m.chat, expires: Date.now() + duration * 1000 });

            await m.reply(`Pinned for ${labels[timeInput]}.`);

            setTimeout(async () => {
                try {
                    await bot.sock.sendMessage(m.chat, { pin: quoted.key, type: 1, time: 0 });
                    activePins.delete(pinId);
                } catch {}
            }, duration * 1000);
        } catch (err) {
            await m.reply(`Failed to pin: ${err.message}`);
        }
    },
};

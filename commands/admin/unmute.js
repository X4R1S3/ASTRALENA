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

const { parseTime, humanize, schedule, cancelAll } = require('../../lib/mute-core');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'unmute', aliases: ['unlock', 'unlockgroup', 'groupopen'],
    category: 'admin', adminOnly: true, groupOnly: true,
    reactions: { start: '🙊' },
    description: 'Unmute the group. .unmute / .unmute after 10m',

    async execute(bot, m, args) {
        const jid    = m.chat;
        const joined = args.join(' ').trim().replace(/\bafter\b/i, '').trim();
        const ms     = joined ? parseTime(joined) : null;

        if (joined && !ms) return m.reply('Bad duration. Try: 10m 1h 6h 1d 7d');

        if (ms) {
            cancelAll({ chat: jid });
            schedule({ type: 'unmuteGroup', chat: jid, expiresAt: Date.now() + ms, mutedBy: m.sender, source: 'delayed' });
            return m.reply(`Orbital reopening scheduled.\nThis group channel will reopen in ${humanize(ms)}.`);
        }

        try { await bot.sock.groupSettingUpdate(jid, 'not_announcement'); }
        catch (e) { return m.reply(`Failed to unmute the group: ${e.message}. The bot must be an admin.`); }

        cancelAll({ chat: jid });
        const all = [];
        try { const meta = await bot.sock.groupMetadata(jid); all.push(...meta.participants.map(p => p.id || p.jid || p.phoneNumber).filter(Boolean)); } catch {}

        await bot.sendMessage(jid, { text: 'Orbital silence has ended.\nThis group channel is open for transmissions again.', mentions: all });
    }
};

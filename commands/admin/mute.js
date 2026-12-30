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
    name: 'mute', aliases: ['lock', 'lockgroup', 'groupclose'],
    category: 'admin', adminOnly: true, groupOnly: true,
    reactions: { start: '😻' },
    description: 'Mute the group. .mute / .mute 10m / .mute after 10m',

    async execute(bot, m, args) {
        const jid    = m.chat;
        const joined = args.join(' ').trim();
        const isAfter = /\bafter\b/i.test(joined);
        const timeStr = joined.replace(/\bafter\b/i, '').trim();
        const ms      = timeStr ? parseTime(timeStr) : null;

        if (timeStr && !ms) return m.reply('Bad duration. Try: 10m 1h 6h 1d 7d');

        if (isAfter && ms) {
            cancelAll({ chat: jid });
            schedule({ type: 'muteGroup', chat: jid, expiresAt: Date.now() + ms, mutedBy: m.sender, source: 'delayed' });
            return m.reply(`Orbital mute scheduled.\nThis group channel will enter communication lockdown in ${humanize(ms)}.`);
        }

        try { await bot.sock.groupSettingUpdate(jid, 'announcement'); }
        catch (e) { return m.reply(`Failed to mute the group: ${e.message}. The bot must be an admin.`); }

        const all = [];
        try { const meta = await bot.sock.groupMetadata(jid); all.push(...meta.participants.map(p => p.id || p.jid || p.phoneNumber).filter(Boolean)); } catch {}

        if (ms) {
            cancelAll({ chat: jid });
            schedule({ type: 'unmuteGroup', chat: jid, expiresAt: Date.now() + ms, mutedBy: m.sender, source: 'timer' });
            return bot.sendMessage(jid, {
                text: `Orbital control has placed this group in communication lockdown.\nDuration: ${humanize(ms)}.\nThe channel will reopen automatically when the timer ends.`,
                mentions: all
            });
        }

        await bot.sendMessage(jid, { text: 'Orbital control has placed this group in communication lockdown.\nThe channel remains closed until an admin reopens it.', mentions: all });
    }
};

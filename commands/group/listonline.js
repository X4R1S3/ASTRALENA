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

const duration = require('../../lib/duration');
const activityStore = require('../../lib/activityStore');
const { CAPTION } = require('../../lib/captionEngine');

async function resolvePhoneJid(bot, jid) {
    const clean = String(jid || '').replace(/:[0-9]+@/, '@');
    if (clean.endsWith('@lid')) {
        try {
            const lidMap = bot?.sock?.signalRepository?.lidMapping;
            if (lidMap?.getPNForLID) {
                const pn = await lidMap.getPNForLID(clean);
                if (pn) return String(pn).replace(/:[0-9]+@/, '@');
            }
        } catch (_) {}
    }
    return clean;
}

function digitsOf(jid) {
    return String(jid || '').split('@')[0].replace(/\D/g, '');
}

function isBotJid(bot, rawJid, phoneJid) {
    const botDigits = digitsOf(bot?.sock?.user?.id);
    const botLidDigits = digitsOf(bot?.sock?.user?.lid);
    const d1 = digitsOf(rawJid);
    const d2 = digitsOf(phoneJid);
    return (botDigits && (d1 === botDigits || d2 === botDigits)) ||
           (botLidDigits && (d1 === botLidDigits || d2 === botLidDigits));
}

module.exports = {
    name: 'listonline',
    aliases: [],
    category: 'group',
    reactions: { start: '🌭' },
    description: 'List members who sent a message within a given time, e.g. .listonline 10m (max 24h).',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const ms = typeof duration.parseDuration === 'function' ? duration.parseDuration(args?.[0]) : null;

        if (ms === null) return m.reply(`Usage: ${prefix}listonline <time>, e.g. ${prefix}listonline 10m`);
        if (ms > duration.MAX_DURATION_MS) return m.reply('Max is 24h.');

        const recent = activityStore.getRecentlyActive(m.chat, ms);
        if (!recent.length) return m.reply('No members have sent a message in that time window.');

        const resolved = [];
        for (const r of recent) {
            const phoneJid = await resolvePhoneJid(bot, r.jid);
            if (isBotJid(bot, r.jid, phoneJid)) continue;
            resolved.push(phoneJid);
        }
        if (!resolved.length) return m.reply('No members have sent a message in that time window.');

        const lines = resolved.map(jid => `@${digitsOf(jid)}`);
        await m.reply(`🟢 Active in the last ${duration.formatDuration(ms)} (${resolved.length}):\n\n${lines.join('\n')}`, { mentions: resolved });
    },
};

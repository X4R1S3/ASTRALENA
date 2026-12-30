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

const { getTarget }                        = require('../../lib/getTarget');
const muteStore                            = require('../../lib/muteStore');
const { CAPTION } = require('../../lib/captionEngine');
const {
    parseTime,
    humanize,
    schedule,
    cancelAll,
    parseTimeOfDay,
    addRecurring,
} = require('../../lib/mute-core');

module.exports = {
    name: 'muteuser', aliases: ['mute -u'], category: 'admin', reactions: { start: '🙀' },
    description: 'Mute a user. .muteuser @user 1h  OR  .muteuser @user after 2h (delayed)',
    adminOnly: true, groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m);
        if (!target) return m.reply(`Reply to a message or tag a user.\n${bot.prefix}muteuser @user [1h] [after 2h]`);

        const key    = muteStore._keyOf(target);
        const joined = args.filter(a => !a.startsWith('@')).join(' ').trim();
        const recurring = joined.match(/^(?:\.?(?:sch[\s-]+)?-?muteuser\s+)?(.+?)\s+to\s+(.+)$/i);

        if (recurring) {
            const timeFrom = parseTimeOfDay(recurring[1]);
            const timeTo = parseTimeOfDay(recurring[2]);
            if (!timeFrom || !timeTo) {
                return m.reply('⚠️ Bad schedule. Use: .sch -muteuser 2am to 6am');
            }

            addRecurring({
                chat: m.chat,
                target: key,
                mutedBy: m.sender,
                type: 'sch-muteUser',
                timeFrom,
                timeTo,
            });
            return m.reply(
                `\`\`\`\n@${target.split('@')[0]} will enter a daily communication blackout from ${recurring[1]} to ${recurring[2]}.\n\`\`\``,
                { mentions: [target] },
            );
        }

        const isAfterMode = /\bafter\b/i.test(joined);
        const timeStr     = joined.replace(/\bafter\b/i, '').trim();
        const ms          = timeStr ? parseTime(timeStr) : null;

        if (timeStr && !ms) return m.reply('⚠️ Bad duration. Use: 10m 1h 6h 1d 7d etc.');

        if (isAfterMode && ms) {
            cancelAll({ chat: m.chat, target: key });
            schedule({ type: 'muteUser', chat: m.chat, target: key, expiresAt: Date.now() + ms, mutedBy: m.sender });
            return m.reply(`\`\`\`\n@${target.split('@')[0]} will enter a communication blackout in ${humanize(ms)}.\n\`\`\``, { mentions: [target] });
        }

        const existing = muteStore.getMute(target);
        if (existing && !existing.stickersOnly) return m.reply(`@${target.split('@')[0]} is already muted.`, { mentions: [target] });

        muteStore.setMute(target, { stickersOnly: false, mutedBy: m.sender, chat: m.chat, mutedAt: Date.now() });

        if (ms) {
            cancelAll({ chat: m.chat, target: key });
            schedule({ type: 'unmuteUser', chat: m.chat, target: key, expiresAt: Date.now() + ms, mutedBy: m.sender });
            return bot.sendMessage(m.chat, { text: `\`\`\`\n@${target.split('@')[0]} has entered a communication blackout.\nDuration: ${humanize(ms)}.\nThe channel will reopen automatically when the timer ends.\n\`\`\``, mentions: [target] });
        }
        await bot.sendMessage(m.chat, { text: `\`\`\`\n@${target.split('@')[0]} has entered a communication blackout.\nThe channel remains closed until an admin unmutes them.\n\`\`\``, mentions: [target] });
    }
};

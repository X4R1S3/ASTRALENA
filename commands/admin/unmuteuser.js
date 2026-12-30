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
const { parseTime, humanize, schedule, cancelAll } = require('../../lib/mute-core');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'unmuteuser', aliases: ['unmute'], category: 'admin', reactions: { start: '🐭' },
    description: 'Unmute a user. .unmuteuser @user  OR  .unmuteuser @user after 1h (delayed)',
    adminOnly: true, groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m);
        if (!target) return m.reply(`Reply to a message or tag a user.\n${bot.prefix}unmuteuser @user [after 1h]`);

        const key    = muteStore._keyOf(target);
        const joined = args.filter(a => !a.startsWith('@')).join(' ').replace(/\bafter\b/i, '').trim();
        const ms     = joined ? parseTime(joined) : null;

        if (joined && !ms) return m.reply('⚠️ Bad duration. Use: 10m 1h 6h 1d 7d etc.');

        if (ms) {
            cancelAll({ chat: m.chat, target: key });
            schedule({ type: 'unmuteUser', chat: m.chat, target: key, expiresAt: Date.now() + ms, mutedBy: m.sender });
            return m.reply(`\`\`\`\n@${target.split('@')[0]} will exit the communication blackout in ${humanize(ms)}.\n\`\`\``, { mentions: [target] });
        }

        let wasAntiMuted = false;
        let forms = [target];
        try { forms = await require('../../lib/banStore').resolveForms(bot, target); } catch {}
        for (const form of forms) wasAntiMuted = muteStore.clearChatMute(form, m.chat) || wasAntiMuted;
        if (!muteStore.getMute(target) && !wasAntiMuted) return m.reply(`@${target.split('@')[0]} isn't muted.`, { mentions: [target] });
        muteStore.clearMute(target);
        cancelAll({ chat: m.chat, target: key });
        await bot.sendMessage(m.chat, { text: `\`\`\`\nOrbital silence has ended for @${target.split('@')[0]}.\nThe communication channel is open again.\n\`\`\``, mentions: [target] });
    }
};

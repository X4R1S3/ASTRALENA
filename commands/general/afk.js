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
    name: 'afk',
    category: 'general',
    reactions: { start: '🦃' },
    description: 'Set/disable AFK. Usage: .afk <reason> | .afk off | .afk config',

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();

        if (sub === 'off') {
            const removed = bot.afkSystem.removeAFK(m.sender);
            if (!removed) return await m.reply(`You are not currently AFK.`);
            const duration = bot.afkSystem._duration(Date.now() - removed.time);
            const count    = (removed.mentions || []).length;
            return await m.reply(
`👋 *AFK disabled.*
Reason you were away: ${removed.reason}
Duration: ${duration}
Mentioned ${count} time(s) while away.`
            );
        }

        if (sub === 'config') {
            const currentMode = await bot.afkSystem.getMode(m.sender);
            return await m.reply(
`⚙️ *AFK CONFIG*
Current mode: *${currentMode.toUpperCase()}*

Modes:
tag     — Only notifies when someone @tags you
mention — Only notifies when someone replies to your message
all     — Both tags AND quoted replies trigger

Change with:
.afk mode tag
.afk mode mention
.afk mode all`
            );
        }

        if (sub === 'mode') {
            const newMode = (args[1] || '').toLowerCase();
            if (!['tag', 'mention', 'all'].includes(newMode)) {
                return await m.reply(`Invalid mode. Use: tag, mention, or all`);
            }
            await bot.afkSystem.setMode(m.sender, newMode);
            return await m.reply(`✅ AFK mode set to: *${newMode.toUpperCase()}*`);
        }

        const reason = args.join(' ').trim() || 'AFK';
        const mode   = await bot.afkSystem.getMode(m.sender);
        bot.afkSystem.setAFK(m.sender, reason, m.pushName);

        await m.reply(
`🌙 *AFK mode enabled*
Reason: ${reason}
Mode: ${mode.toUpperCase()}
I will notify the group and DM you when someone tags or replies to your message.
Send any message to disable AFK.`
        );
    }
};

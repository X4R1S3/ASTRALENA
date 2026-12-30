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

const { applyMode, isModeEnabled, setModeEnabled } = require('../../lib/advancedGroupSettings');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'smart',
    category: 'admin',
    reactions: { start: '🙈' },
    description: 'Advanced group protection — SMART: every anti-system warns up to N times before kicking. .smart on/off toggles it, .smart warn [1-3] sets N.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const groupId = m.chat;
        const sub = (args[0] || '').toLowerCase();
        let n = 3;

        if (sub === 'off') {
            setModeEnabled(groupId, 'smart', false);
            return await m.reply('❌ SMART mode *DISABLED* for this group.');
        }

        if (sub === 'warn') {
            n = parseInt(args[1]);
            if (!n || n < 1 || n > 3) {
                return await m.reply(`Usage: ${bot.prefix}smart warn [1-3]`);
            }
            setModeEnabled(groupId, 'smart', true);
        } else if (sub === 'on') {
            setModeEnabled(groupId, 'smart', true);
        } else if (!isModeEnabled(groupId, 'smart')) {
            return await m.reply(`🔒 SMART mode is OFF for this group. Run ${bot.prefix}smart on to enable it.`);
        }

        const { applied } = applyMode(groupId, 'smart', n);

        const text =
`*SMART MODE ENABLED*

Every anti-system now warns up to ${n}/${n} times before kicking:
${applied.map(s => `• ${s}`).join('\n')}

Anti-GC-Status stays on KICK. Admins are always exempt.`;
        return await m.reply(text);
    }
};

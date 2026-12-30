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
    name: 'hyper',
    category: 'admin',
    reactions: { start: '👽' },
    description: 'Advanced group protection — HYPER: every anti-system kicks immediately. .hyper on/off toggles it for this group.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const groupId = m.chat;
        const sub = (args[0] || '').toLowerCase();

        if (sub === 'off') {
            setModeEnabled(groupId, 'hyper', false);
            return await m.reply('❌ HYPER mode *DISABLED* for this group.');
        }

        if (sub === 'on') {
            setModeEnabled(groupId, 'hyper', true);
        } else if (!isModeEnabled(groupId, 'hyper')) {
            return await m.reply(`🔒 HYPER mode is OFF for this group. Run ${bot.prefix}hyper on to enable it.`);
        }

        const { applied } = applyMode(groupId, 'hyper');

        const text =
`*HYPER MODE ENABLED*

Every anti-system now *KICKS* immediately:
${applied.map(s => `• ${s}`).join('\n')}

Admins are always exempt.`;
        return await m.reply(text);
    }
};

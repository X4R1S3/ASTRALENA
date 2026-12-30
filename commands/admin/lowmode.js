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
    name: 'low',
    category: 'admin',
    reactions: { start: '😸' },
    description: 'Advanced group protection — LOW: every anti-system deletes only. .low on/off toggles it for this group.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const groupId = m.chat;
        const sub = (args[0] || '').toLowerCase();

        if (sub === 'off') {
            setModeEnabled(groupId, 'low', false);
            return await m.reply('❌ LOW mode *DISABLED* for this group.');
        }

        if (sub === 'on') {
            setModeEnabled(groupId, 'low', true);
        } else if (!isModeEnabled(groupId, 'low')) {
            return await m.reply(`🔒 LOW mode is OFF for this group. Run ${bot.prefix}low on to enable it.`);
        }

        const { applied, skipped } = applyMode(groupId, 'low');

        let text =
`*LOW MODE ENABLED*

Every anti-system now just *DELETES*:
${applied.map(s => `• ${s}`).join('\n')}

Anti-GC-Status stays on KICK. Admins are always exempt.`;

        if (skipped.length) {
            text += `\n\n_${skipped.join(', ')}: no delete action available, left unchanged._`;
        }

        return await m.reply(text);
    }
};

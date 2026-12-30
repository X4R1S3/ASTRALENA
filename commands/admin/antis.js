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

const { buildPanel, applyPreset } = require('../../lib/antiSystems');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'antis',
    aliases: ['antisystems', 'antilist', 'protection'],
    category: 'admin',
    reactions: { start: '🤭' },
    description: 'Show the status of every anti-system in this group (.antis preset applies the recommended setup)',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'preset' || sub === 'default' || sub === 'recommended') {
            applyPreset(m.chat);
            return await m.reply(`Recommended anti-system setup applied.\n\n${buildPanel(m.chat)}`);
        }
        return await m.reply(`*ANTI SYSTEMS*\n\n${buildPanel(m.chat)}\n\n${bot.prefix}antis preset — apply the recommended setup\nToggle any one with its own command, e.g. ${bot.prefix}antilink on`);
    },
};

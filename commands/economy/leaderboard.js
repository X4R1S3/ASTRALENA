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

const { loadDB, getLeaderboard, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'leaderboard',
    aliases: ['richlist', 'lb', 'top'],
    category: 'economy',
    reactions: { start: '🐫' },
    description: 'Top 10 richest users',

    async execute(bot, m, args) {
        const db = loadDB();
        const top = getLeaderboard(db, 10);

        if (!top.length) return await m.reply('No economy data yet. Start earning with *.daily*!');

        const medals = ['🥇','🥈','🥉'];
        const rows = top.map((entry, i) => {
            const medal = medals[i] || `${i + 1}.`;
            const num = entry.jid.split('@')[0];
            return `${medal} +${num}  —  *${fmt(entry.total)}* ${CURRENCY}  ⭐ Lv.${entry.level}`;
        }).join('\n');

        await m.reply(`🏆 *RICH LIST — TOP ${top.length}*\n─────────────\n${rows}\n─────────────`);
    }
};

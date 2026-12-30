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

const { loadDB, getUser, fmt, xpForLevel } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'levelup',
    aliases: ['lvlup', 'nextlevel'],
    category: 'economy',
    reactions: { start: '🦘' },
    description: 'Check XP requirements for next level',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const rows = [];
        for (let i = user.level; i <= user.level + 5; i++) {
            const xp = xpForLevel(i + 1);
            const marker = i === user.level ? ' ← *you are here*' : '';
            rows.push(`Level *${i}* → *${i + 1}*: *${fmt(xp)}* XP needed${marker}`);
        }

        await m.reply(`📈 *LEVEL REQUIREMENTS*\n─────────────\n${rows.join('\n')}\n─────────────\nYour XP: *${fmt(user.xp)}*`);
    }
};

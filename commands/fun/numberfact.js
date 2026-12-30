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
    name: 'numberfact',
    aliases: ['numfact', 'number'],
    category: 'fun',
    reactions: { start: '🐇' },
    description: 'Get an interesting fact about a number',
    execute: async (sock, m, args) => {
        const n = Number.parseInt(args[0], 10);
        if (!Number.isFinite(n)) return m.reply('Usage: .numberfact <number>');
        const facts = [
            `${n} is ${n % 2 ? 'odd' : 'even'}.`,
            Number.isInteger(Math.sqrt(n)) && n > 0 ? `${n} is a perfect square.` : null,
            `The digit sum of ${n} is ${String(Math.abs(n)).split('').reduce((sum, d) => sum + Number(d), 0)}.`
        ].filter(Boolean);
        return m.reply(`🔢 Number fact for ${n}:\n${facts.join('\n')}`);
    }
};

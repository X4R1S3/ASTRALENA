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

const { loadDB, saveDB, getUser, onCooldown, setCooldown, formatCooldown, addXP, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

const COOLDOWN = 2 * 60 * 1000;

const RESPONSES = [
    { msg: 'A stranger felt sorry for you', success: true },
    { msg: 'Someone tossed you some change', success: true },
    { msg: 'A rich user dropped their wallet near you', success: true },
    { msg: 'Nobody wants to help you 😢', success: false },
    { msg: 'You were ignored completely', success: false },
    { msg: 'Someone laughed at you and walked away', success: false },
];

module.exports = {
    name: 'beg',
    category: 'economy',
    reactions: { start: '🐧' },
    description: 'Beg for coins (2 min cooldown)',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const wait = onCooldown(user, 'beg', COOLDOWN);
        if (wait) return await m.reply(`⏳ You've begged too recently!\nWait *${formatCooldown(wait)}*.`);

        setCooldown(user, 'beg');

        const resp = RESPONSES[Math.floor(Math.random() * RESPONSES.length)];
        if (!resp.success) {
            saveDB(db);
            return await m.reply(`🙏 *BEG FAILED*\n─────────────\n${resp.msg}.`);
        }

        const earned = Math.floor(Math.random() * 80) + 10;
        user.wallet += earned;
        user.stats.earned = (user.stats.earned || 0) + earned;
        addXP(user, 5);
        saveDB(db);

        await m.reply(`🙏 *BEGGING SUCCESS!*\n─────────────\n${resp.msg}!\n+*${fmt(earned)}* ${CURRENCY}\n💼 Balance: *${fmt(user.wallet)}* ${CURRENCY}`);
    }
};

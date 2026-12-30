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

const { loadDB, saveDB, getUser, addXP, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

const MAX_GAMBLE = 500;

module.exports = {
    name: 'gamble',
    aliases: ['coinflip50'],
    category: 'economy',
    reactions: { start: '🐘' },
    description: `Gamble your coins on a 50/50 chance to double them (max ${MAX_GAMBLE}). Usage: .gamble <amount>`,

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const amount = parseInt(args[0]);
        if (!amount || amount <= 0) return await m.reply(`Usage: *.gamble <amount>*\nExample: .gamble 200`);
        if (amount > MAX_GAMBLE) return await m.reply(`❌ Maximum gamble amount is *${fmt(MAX_GAMBLE)}* ${CURRENCY}.`);
        if (amount > user.wallet) return await m.reply(`❌ You only have *${fmt(user.wallet)}* ${CURRENCY} in your wallet.`);

        const win = Math.random() > 0.5;

        if (win) {
            user.wallet += amount;
            user.stats.earned = (user.stats.earned || 0) + amount;
            addXP(user, 10);
            saveDB(db);
            return await m.reply(`🎰 *YOU WON!* 🎉\n─────────────\nBet: *${fmt(amount)}* ${CURRENCY}\nWon: +*${fmt(amount)}* ${CURRENCY}\n💼 Balance: *${fmt(user.wallet)}* ${CURRENCY}`);
        }

        user.wallet -= amount;
        user.stats.lost = (user.stats.lost || 0) + amount;
        saveDB(db);
        await m.reply(`🎰 *YOU LOST!* 😔\n─────────────\nBet: *${fmt(amount)}* ${CURRENCY}\nLost: -*${fmt(amount)}* ${CURRENCY}\n💼 Balance: *${fmt(user.wallet)}* ${CURRENCY}`);
    }
};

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

const { loadDB, saveDB, getUser, fmt, CURRENCY } = require('../../lib/economyEngine');
const { requirePin } = require('../../lib/economyPin');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'deposit',
    aliases: ['dep', 'depall'],
    category: 'economy',
    reactions: { start: '🦀' },
    description: 'Deposit coins into your bank. Usage: .deposit <amount|all> (or .depall to deposit everything)',

    async execute(bot, m, args, cmdName) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const input = cmdName === 'depall' ? 'all' : (args[0] || '').toLowerCase();
        const amount = input === 'all' ? user.wallet : parseInt(input);
        const pinCheck = requirePin(user, args[1]);
        if (!pinCheck.ok) return await m.reply(pinCheck.message);

        if (!amount || amount < 1) return await m.reply(`Usage: *.deposit <amount>* or *.deposit all*`);
        if (amount > user.wallet) return await m.reply(`❌ You only have *${fmt(user.wallet)}* ${CURRENCY} in your wallet.`);

        user.wallet -= amount;
        user.bank   += amount;
        saveDB(db);

        await m.reply(`🏦 *DEPOSIT SUCCESSFUL!*\n─────────────\nDeposited: *${fmt(amount)}* ${CURRENCY}\n👜 Wallet: *${fmt(user.wallet)}* ${CURRENCY}\n🏦 Bank:   *${fmt(user.bank)}* ${CURRENCY}`);
    }
};

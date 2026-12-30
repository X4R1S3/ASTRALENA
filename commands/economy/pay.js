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

const { getTarget } = require('../../lib/getTarget');
const { loadDB, saveDB, getUser, fmt, CURRENCY } = require('../../lib/economyEngine');
const { requirePin } = require('../../lib/economyPin');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'pay',
    aliases: ['transfer', 'send'],
    category: 'economy',
    reactions: { start: '🐎' },
    description: 'Send coins to another user. Usage: .pay @user <amount>',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const targetJid = getTarget(m);
        const amount    = parseInt(args[1] || args[0]);

        if (!targetJid) return await m.reply(`Usage: *.pay @user <amount>*\nExample: .pay @john 500`);
        if (targetJid === m.sender.replace(/:[0-9]+@/, '@')) return await m.reply(`❌ You can't pay yourself!`);
        if (!amount || amount < 1) return await m.reply(`❌ Enter a valid amount.`);
        if (amount > user.wallet) return await m.reply(`❌ Insufficient funds. You have *${fmt(user.wallet)}* ${CURRENCY}.`);

        const pinCheck = requirePin(user, args[2] || args[1]);
        if (!pinCheck.ok) return await m.reply(pinCheck.message);

        const target = getUser(db, targetJid);
        user.wallet   -= amount;
        target.wallet += amount;
        saveDB(db);

        await m.reply(`💸 *TRANSFER SUCCESSFUL!*\n─────────────\nSent *${fmt(amount)}* ${CURRENCY} to @${targetJid.split('@')[0]}\n💼 Your Balance: *${fmt(user.wallet)}* ${CURRENCY}`);
    }
};

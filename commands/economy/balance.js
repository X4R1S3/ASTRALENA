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

const { loadDB, getUser, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'balance',
    aliases: ['bal', 'wallet'],
    category: 'economy',
    reactions: { start: '🦄' },
    description: 'Check your coin balance',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const text =
`💰 *WALLET BALANCE*

👜 Wallet: *${fmt(user.wallet)}* ${CURRENCY}
🏦 Bank:   *${fmt(user.bank)}* ${CURRENCY}

💎 Total:  *${fmt(user.wallet + user.bank)}* ${CURRENCY}`;

        await m.reply(text);
    }
};

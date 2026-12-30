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

const bankStore = require('../../lib/bankStore');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'bank',
    aliases: ['aza', 'account'],
    category: 'tools',
    reactions: { start: '👎' },
    description: 'View the bank/account details set by the owner.',

    async execute(bot, m) {
        const details = bankStore.get();

        if (!details.accNumber) {
            return m.reply(`No account set yet. Use ${bot.prefix}setbank to add one.`);
        }

        let msg =
            `Bank: ${details.bankName}\n` +
            `Account: ${details.accNumber}\n` +
            `Name: ${details.accName}`;

        if (details.phone) msg += `\nPhone: ${details.phone}`;
        if (details.note) msg += `\nNote: ${details.note}`;

        await m.reply(msg);
    },
};

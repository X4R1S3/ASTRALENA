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
    name: 'setbank',
    aliases: ['setaza', 'sendaza'],
    category: 'tools',
    reactions: { start: '😎' },
    description: 'Set the bank/account details shown by .bank. Owner only.',
    usage: '.setbank <Bank> <AccNumber> <AccName> [Phone] [Note]',
    ownerOnly: true,

    async execute(bot, m, args) {
        if (args.length < 3) {
            return m.reply(
                `Usage: ${bot.prefix}setbank Bank AccNumber AccName [Phone] [Note]\n` +
                `Example: ${bot.prefix}setbank Opay 8123456789 John Doe 08012345678 Donation`
            );
        }

        const bankName = args[0];
        const accNumber = args[1];
        const remaining = args.slice(2);

        const accName = remaining.slice(0, remaining.length - (remaining.length > 2 ? 2 : 0)).join(' ');
        const phone = remaining.length > 2 ? remaining[remaining.length - 2] : '';
        const note = remaining.length > 2 ? remaining[remaining.length - 1] : '';

        bankStore.set({
            bankName,
            accNumber,
            accName,
            phone,
            note,
            setBy: m.sender.split('@')[0],
        });

        let msg =
            `Account updated.\n` +
            `Bank: ${bankName}\n` +
            `Account: ${accNumber}\n` +
            `Name: ${accName}`;

        if (phone) msg += `\nPhone: ${phone}`;
        if (note) msg += `\nNote: ${note}`;

        await m.reply(msg);
    },
};

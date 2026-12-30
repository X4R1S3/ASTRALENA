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

const { getEmoji, setEmoji } = require('../../lib/vvReact');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'vvemoji',
    aliases: ['vvreact', 'setvv'],
    category: 'owner',
    ownerOnly: true,
    description: 'Set the emoji that sends a view-once to your DM when you react with it',

    async execute(bot, m, args) {
        const value = (args[0] || '').trim();
        const prefix = bot.prefix || '.';
        if (!value) {
            return m.reply(`VV react emoji: ${getEmoji() || 'off'}\n${prefix}vvemoji 👀\n${prefix}vvemoji off`);
        }
        if (value.toLowerCase() === 'off') {
            setEmoji('');
            return m.reply('VV react is off.');
        }
        if (!/\p{Extended_Pictographic}/u.test(value)) return m.reply('Send one emoji.');
        setEmoji(value);
        return m.reply(`React to a view-once with ${value} and it comes to your DM.`);
    },
};

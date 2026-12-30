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
    name: 'owner',
    aliases: ['creator'],
    category: 'general',
    reactions: { start: '🌈' },
    description: 'Show bot owner contact as vCard',

    async execute(bot, m, args) {
        const owner  = bot.config.owner;
        const number = owner.number.replace('@s.whatsapp.net', '');
        const name   = owner.name || 'Owner';

        const vcard =
`BEGIN:VCARD
VERSION:3.0
FN:${name}
ORG:${bot.config.botName};
TEL;type=CELL;type=VOICE;waid=${number}:+${number}
END:VCARD`;

        await bot.sock.sendMessage(m.chat, {
            contacts: {
                displayName: name,
                contacts: [{ vcard }]
            }
        });
    }
};

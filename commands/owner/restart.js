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

const power = require('../../lib/powerControl');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'restart',
    aliases: ['reboot'],
    category: 'owner',
    reactions: { start: '😃' },
    ownerOnly: true,
    description: 'Restart the bot',

    async execute(bot, m) {
        if (!(m.key?.fromMe || bot.permission.isOwner(m.sender))) return m.reply('Owner only command');
        await m.reply('_𝌫 restarting bot..._');
        power.restart(bot, { chat: m.chat });
    },
};

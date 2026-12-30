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
    name: 'shutdown',
    aliases: ['poweroff'],
    category: 'owner',
    reactions: { start: '🤓' },
    ownerOnly: true,
    description: 'Shut the bot down (it can only be started again from the panel)',

    async execute(bot, m) {
        if (!(m.key?.fromMe || bot.permission.isOwner(m.sender))) return m.reply('Owner only command');
        await m.reply('_𝌫 shutting down..._');
        power.shutdown(bot);
    },
};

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
    name: 'location',
    aliases: ['loc'],
    category: 'tools',
    reactions: { start: '🧡' },
    description: 'Send a location pin from latitude and longitude.',
    usage: '.location 6.5244,3.3792',

    async execute(bot, m, args) {
        const [latRaw, lonRaw] = args.join(' ').split(',').map(p => p?.trim());
        const latitude = Number(latRaw);
        const longitude = Number(lonRaw);

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return await m.reply(`Usage: *${bot.prefix}location 6.5244,3.3792*`);
        }

        await bot.sendMessage(m.chat, {
            location: { degreesLatitude: latitude, degreesLongitude: longitude }
        });
    },
};

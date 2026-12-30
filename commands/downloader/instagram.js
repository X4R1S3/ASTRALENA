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

'use strict';

const { runDownload } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'instagram',
    aliases: ['ig', 'insta', 'igdl', 'reel'],
    category: 'downloader',
    reactions: { start: '🐔' },
    description: 'Download an Instagram reel, video or post (add "mp3" for audio only).',
    usage: '.ig <url> [mp3]',

    async execute(bot, m, args) {
        return runDownload(bot, m, args, {
            platforms: ['instagram'],
            usage:
                `Usage: ${bot.prefix}ig <Instagram link>\n` +
                `Example: ${bot.prefix}ig https://www.instagram.com/reel/CODE/\n\n` +
                'Private posts need a cookies file (SOCIAL_DL_COOKIES).',
        });
    },
};

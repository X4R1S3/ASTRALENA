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

const { runDownload, MAX_VIDEO_SECONDS } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'ytmp4',
    aliases: ['ytvideo', 'ytv'],
    category: 'downloader',
    reactions: { start: '🐊' },
    description: 'Download a YouTube video (up to 10 min by default).',
    usage: '.ytmp4 <url> [720p|480p|best]',

    async execute(bot, m, args) {
        return runDownload(bot, m, args, {
            platforms: ['youtube'],
            maxSeconds: MAX_VIDEO_SECONDS,
            usage: `Usage: ${bot.prefix}ytmp4 <YouTube url> [720p|480p|best]\nYou can also reply to a message that has a link.`,
        });
    },
};

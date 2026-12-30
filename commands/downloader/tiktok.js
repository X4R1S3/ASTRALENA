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
    name: 'tiktok',
    aliases: ['tt', 'tiktokdl', 'ttdl'],
    category: 'downloader',
    reactions: { start: '🐠' },
    description: 'Download a TikTok video without watermark (add "mp3" for audio only).',
    usage: '.tt <url> [mp3]',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        return runDownload(bot, m, args, {
            platforms: ['tiktok'],
            noWatermark: true,
            usage:
                'Provide a valid TikTok URL!\n\n' +
                'Example:\n' +
                `${prefix}tt https://www.tiktok.com/@user/video/123456789\n` +
                `${prefix}tt https://vt.tiktok.com/ZSxxxxxx/ mp3\n\n` +
                'Or reply to a message with a TikTok link.',
        });
    },
};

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
    name: 'pinterest',
    aliases: ['pint', 'pindl'],
    category: 'downloader',
    reactions: { start: '🐤' },
    description: 'Download a Pinterest image or video.',
    usage: '.pinterest <link>',

    async execute(bot, m, args) {
        return runDownload(bot, m, args, {
            platforms: ['pinterest'],
            usage: `Usage: ${bot.prefix}pinterest <pin link>\nExample: ${bot.prefix}pinterest https://www.pinterest.com/pin/1234567890/`,
        });
    },
};

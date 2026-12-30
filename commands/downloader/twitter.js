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
    name: 'twitter',
    aliases: ['xdl', 'twdl', 'tw'],
    category: 'downloader',
    reactions: { start: '🐟' },
    description: 'Download Twitter/X videos and images.',
    usage: '.tw <tweet url>',

    async execute(bot, m, args) {
        return runDownload(bot, m, args, {
            platforms: ['twitter'],
            usage: `Please provide a valid Twitter/X URL.\nExample: ${bot.prefix}tw https://x.com/user/status/123`,
        });
    },
};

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

const { runDownload, PLATFORMS } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'dl',
    aliases: ['download', 'sdl', 'social', 'getmedia'],
    category: 'downloader',
    reactions: { start: '🐼' },
    description: 'Download from any supported platform: YouTube, TikTok, Facebook, Instagram, Twitter/X, Pinterest, CapCut.',
    usage: '.dl <link> [mp3] [720p|480p|best]',

    async execute(bot, m, args) {
        const list = Object.values(PLATFORMS).map(p => `• ${p.label}`).join('\n');
        return runDownload(bot, m, args, {
            usage:
                `*Universal downloader*\n\n` +
                `Usage: ${bot.prefix}dl <link> [mp3] [720p|480p|best]\n` +
                `You can also reply to a message that has a link.\n\n` +
                `Supported:\n${list}`,
        });
    },
};

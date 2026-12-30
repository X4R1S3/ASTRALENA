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
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'wallpaperids',
    aliases: ['themeids'],
    category: 'owner',
    description: 'List WhatsApp chat colour-scheme IDs',
    ownerOnly: true,

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const lines = ct.FAMILY_IDS.map((id, i) => `${i + 1}. ${id} → ${ct.familyWireId(id)}`).join('\n');
        return (args.reply || (t => m.reply(t)))(
            `WhatsApp chat colour schemes:\n\n${lines}\n\nTest one with: ${prefix}testwallpaper WhatsApp-Green\n\n` +
            'These are static colour-scheme IDs, not animated wallpaper IDs. Animated wallpapers need a separate real asset ID.');
    },
};

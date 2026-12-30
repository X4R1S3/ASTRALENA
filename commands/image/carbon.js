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

const { guard, rawArgText, quotedText, sendImage } = require('../../lib/imageKit');
const fx = require('../../lib/imageFx');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'carbon',
    aliases: ['code', 'codeimg'],
    category: 'image',
    reactions: { start: '🥤' },
    description: 'Turn code into a syntax-highlighted screenshot.',
    usage: '.carbon <code> (or reply to a message with code)',

    async execute(bot, m) {
        return guard(m, async () => {
            const code = quotedText(m).trim() || rawArgText(m).trim();
            if (!code) {
                return m.reply(`Provide code or reply to a message with code.\nExample: ${bot.prefix || '.'}carbon console.log("Hello World")`);
            }
            await sendImage(bot, m, fx.carbon(code), { mimetype: 'image/png' });
        });
    },
};

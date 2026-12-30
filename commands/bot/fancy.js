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

const { applyFancyFont, FANCY_FONT_COUNT } = require('../../lib/fontEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'fancy',
    aliases: ['fancytext', 'ft'],
    category: 'bot',
    reactions: { start: '😱' },
    description: 'Generate fancy text in a chosen font style',

    async execute(bot, m, args) {
        if (args.length < 2) return await m.reply(
`Usage: ${bot.prefix}fancy <number> <text>
Example: ${bot.prefix}fancy 1 ASTRALENA-AI
Styles: ${FANCY_FONT_COUNT}
List: ${bot.prefix}botfont`);

        const num  = parseInt(args[0]);
        const text = args.slice(1).join(' ');

        if (isNaN(num) || num < 1 || num > FANCY_FONT_COUNT) {
            return await m.reply(`Font number must be 1-${FANCY_FONT_COUNT}.\nSee all styles: ${bot.prefix}botfont`);
        }

        const result = applyFancyFont(text, num);
        await m.reply(`${result}`, {}, { skipBotFont: true });
    }
};

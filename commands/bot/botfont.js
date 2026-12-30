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
    name: 'botfont',
    aliases: ['fonts', 'fontlist'],
    category: 'bot',
    reactions: { start: '😇' },
    description: 'List all available fancy text styles',

    async execute(bot, m) {
        const preview = 'ASTRALENA AI';
        const styles = Array.from(
            { length: FANCY_FONT_COUNT },
            (_, index) => `${index + 1}. ${applyFancyFont(preview, index + 1)}`
        );
        await m.reply(styles.join('\n'), {}, { skipBotFont: true });
    }
};

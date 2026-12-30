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

const { CAPTION } = require('../../lib/captionEngine');
module.exports = {
    name: 'proverb',
    aliases: ['saying', 'wisdom', 'adage'],
    category: 'fun',
    reactions: { start: '🐿️' },
    description: 'Get a random proverb',
    execute: async (sock, m) => {
        const sayings = [
            'A stitch in time saves nine.',
            'Actions speak louder than words.',
            'Better late than never.',
            'Knowledge is power.',
            'Practice makes perfect.',
            'Fortune favors the bold.',
            'Where there is a will, there is a way.'
        ];
        return m.reply(`📖 ${sayings[Math.floor(Math.random() * sayings.length)]}`);
    }
};

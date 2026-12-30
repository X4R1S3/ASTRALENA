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
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'base64',
    alias: ['b64'],
    category: 'tools',
    reactions: { start: '👋' },
    desc: 'Encode or decode Base64 text',
    usage: 'base64 <encode|decode> <text>',
    execute: async (sock, m, args) => {
        const mode = String(args[0] || '').toLowerCase();
        if (!['encode', 'decode', 'enc', 'dec'].includes(mode) || args.length < 2) {
            return m.reply(`Usage: ${m.bot?.prefix || '!'}base64 encode Hello World\n${m.bot?.prefix || '!'}base64 decode SGVsbG8=`);
        }
        const input = args.slice(1).join(' ');
        try {
            const output = mode === 'encode' || mode === 'enc'
                ? Buffer.from(input, 'utf8').toString('base64')
                : Buffer.from(input, 'base64').toString('utf8');
            return m.reply(output);
        } catch {
            return m.reply('Invalid Base64 string.');
        }
    }
};

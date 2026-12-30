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
    name: 'json',
    aliases: ['jsonformat', 'prettyjson'],
    category: 'tools',
    reactions: { start: '💚' },
    desc: 'Format JSON data',
    execute: async (sock, m, args) => {
        const input = args.join(' ').trim();
        if (!input) return m.reply('Usage: .json {"key":"value"}');
        try { return m.reply('```\n' + JSON.stringify(JSON.parse(input), null, 2) + '\n```'); }
        catch { return m.reply('Invalid JSON.'); }
    }
};

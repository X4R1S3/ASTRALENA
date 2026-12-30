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
    name: 'urlencode',
    aliases: ['encodeurl', 'urldecode', 'decodeurl'],
    category: 'tools',
    reactions: { start: '🧐' },
    desc: 'Encode or decode URL text',
    execute: async (sock, m, args) => {
        const command = String(m.command || m.cmd || '').toLowerCase();
        const input = args.join(' ');
        if (!input) return m.reply('Usage: .urlencode <text> or .urldecode <encoded>');
        try { return m.reply(command.includes('decode') ? decodeURIComponent(input) : encodeURIComponent(input)); }
        catch { return m.reply('Invalid URL text.'); }
    }
};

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

const crypto = require('crypto');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'password',
    aliases: ['passwd', 'genpass'],
    category: 'tools',
    reactions: { start: '🤍' },
    description: 'Generate a secure random password',
    execute: async (sock, m, args) => {
        const length = Math.min(Math.max(Number.parseInt(args[0], 10) || 16, 6), 64);
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
        const bytes = crypto.randomBytes(length);
        const password = [...bytes].map(byte => alphabet[byte % alphabet.length]).join('');
        return m.reply(`🔐 Password (${length} chars):\n${password}`);
    }
};

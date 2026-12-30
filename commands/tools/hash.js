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
const crypto = require('crypto');
const { CAPTION } = require('../../lib/captionEngine');
module.exports = {
  name: 'hash', alias: ['md5', 'sha1', 'sha256'], category: 'tools',
    reactions: { start: '💙' }, desc: 'Generate hashes',
  execute: async (sock, m, args) => {
    const text = args.join(' '); if (!text) return m.reply('Usage: hash <text>');
    const command = String(m.command || 'hash').toLowerCase();
    const algorithms = ['md5','sha1','sha256'].includes(command) ? [command] : ['md5','sha1','sha256','sha512'];
    return m.reply(algorithms.map(a => `${a.toUpperCase()}: ${crypto.createHash(a).update(text).digest('hex')}`).join('\n'));
  }
};

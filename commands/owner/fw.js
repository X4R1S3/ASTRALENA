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
module.exports = { name: 'forward', aliases: ['fw', 'fwd'], category: 'owner',
    reactions: { start: '👎' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { const target = args[0] || m.chat; if (!m.quoted) return reply('Reply to a message and provide a target JID.'); if (!args[0]) return reply('Usage: .fw <target JID>'); try { await sock.copyNForward(target, m.quoted, true); return reply('Message forwarded.'); } catch (error) { return reply(`Forward failed: ${error.message}`); } } };

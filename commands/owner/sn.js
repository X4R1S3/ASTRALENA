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
module.exports = { name: 'sn', aliases: ['myname', 'username'], category: 'owner',
    reactions: { start: '🧐' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { const name = args.join(' ').trim(); if (!name) return reply('Usage: .sn <name>'); try { await sock.updateProfileName(name); return reply(`Profile name updated: ${name}`); } catch (error) { return reply(`Profile name update failed: ${error.message}`); } } };

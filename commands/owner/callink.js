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
module.exports = { name: 'callink', aliases: ['calllink'], category: 'owner',
    reactions: { start: '🛒' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { const phone = String(args[0] || '').replace(/\D/g, ''); if (!phone) return reply('Usage: .callink <phone number>'); const jid = `${phone}@s.whatsapp.net`; try { const link = await sock.genCallLink?.('audio', 300); return reply(link || `Call target: ${jid}`); } catch (error) { return reply(`Call link failed: ${error.message}`); } } };

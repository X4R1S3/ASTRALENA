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
module.exports = { name: 'report', aliases: ['reportwa'], category: 'owner',
    reactions: { start: '😀' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { if (!m.quoted) return reply('Reply to the contact message you want to report.'); const target = m.quoted.sender || m.quoted.participant; if (!target) return reply('Could not resolve the reported contact.'); try { if (typeof sock.reportContact !== 'function') return reply('Report is not supported by this WhatsApp connection.'); await sock.reportContact(target, [{ id: m.quoted.key?.id, remoteJid: m.chat, participant: target, fromMe: false }]); return reply(`Reported @${target.split('@')[0]}.`, { mentions: [target] }); } catch (error) { return reply(`Report failed: ${error.message}`); } } };

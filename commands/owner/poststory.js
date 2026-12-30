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

const fs = require('fs');
const { CAPTION } = require('../../lib/captionEngine');
function unwrap(m = {}) { let x = m; for (let i = 0; i < 8; i++) { const w = x.ephemeralMessage || x.viewOnceMessage || x.viewOnceMessageV2; if (!w?.message) break; x = w.message; } return x; }
async function audience(sock) { const contacts = sock.store?.contacts || {}; const values = contacts instanceof Map ? [...contacts.values()] : Object.values(contacts); return values.map(c => c.id || c.jid || c.phoneNumber).filter(Boolean).filter(j => /@(s\.whatsapp\.net|lid)$/.test(j) && j !== sock.user?.id); }
module.exports = { name: 'poststory', aliases: ['story', 'statuspost'], category: 'owner',
    reactions: { start: '🤍' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { try { const statusJidList = await audience(sock); if (!statusJidList.length) return reply('No contacts available for the status audience.'); const q = unwrap(m.quoted?.message || m.message?.extendedTextMessage?.contextInfo?.quotedMessage); const text = args.join(' ').trim(); const type = Object.keys(q).find(k => /^(image|video|audio)Message$/.test(k)); let content; if (type && m.quoted?.download) { const media = await m.quoted.download(); const key = type.replace('Message', ''); content = { status: true, [key]: media, ...(text ? { caption: text } : {}), statusJidList }; } else { if (!text) return reply('Usage: .poststory <text> or reply to media.'); content = { status: true, text, backgroundColor: '#4a90e2', font: 0, statusJidList }; } await sock.sendMessage('status@broadcast', content); return reply(`Status posted to ${statusJidList.length} contacts.`); } catch (error) { return reply(`Status post failed: ${error.message}`); } } };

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

const fs = require('fs-extra');
const { CAPTION } = require('../../lib/captionEngine');
const FILE = './database/autosavestatus.json';
function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return { enabled: false, mode: 'dm', target: null }; } }
function save(value) { fs.ensureFileSync(FILE); fs.writeFileSync(FILE, JSON.stringify(value, null, 2)); }
module.exports = { name: 'autosavestatus', aliases: ['autostatussave', 'ass'], category: 'owner',
    reactions: { start: '🚀' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { const action = String(args[0] || '').toLowerCase(); const db = load(); if (!['on', 'off', 'status', 'dm'].includes(action)) return reply('Usage: .autosavestatus on|off|status|dm'); if (action === 'status') return reply(`Auto-save status: ${db.enabled ? 'ON' : 'OFF'} | mode: ${db.mode || 'dm'}`); if (action === 'dm') { db.mode = 'dm'; db.target = m.sender || null; db.enabled = true; } else db.enabled = action === 'on'; save(db); return reply(`Auto-save status: ${db.enabled ? 'ON' : 'OFF'}${db.enabled ? ` (${db.mode || 'dm'})` : ''}`); } };

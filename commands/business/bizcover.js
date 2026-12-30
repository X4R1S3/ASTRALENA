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
const path = require('path');
const { downloadMediaMessage } = require('../../lib/baileys');
const { ensure } = require('../../lib/business');
const { CAPTION } = require('../../lib/captionEngine');
const storePath = path.join(__dirname, '../../database/bizcover.json');
const load = () => { try { return JSON.parse(fs.readFileSync(storePath, 'utf8')); } catch { return {}; } };
const save = (v) => { fs.mkdirSync(path.dirname(storePath), { recursive: true }); fs.writeFileSync(storePath, JSON.stringify(v, null, 2)); };
module.exports = { name: 'bizcover', aliases: ['coverphoto', 'bizcov'], category: 'business',
    reactions: { start: '😈' }, owner: true, description: 'Manage WhatsApp Business cover photo', async execute(bot, m, args) { const action = String(args[0] || '').toLowerCase(); if (!action) return m.reply(`Usage: ${bot.prefix}bizcover set|get|delete`); try { if (action === 'set') { const quoted = m.quoted || m; const image = quoted.message?.imageMessage; if (!image) return m.reply('Reply to an image with bizcover set.'); ensure(bot.sock, 'updateCoverPhoto'); const buffer = await downloadMediaMessage({ message: quoted.message, key: quoted.key }, 'buffer', {}); const id = await bot.sock.updateCoverPhoto(buffer); save({ id: String(id), updatedAt: Date.now() }); return m.reply(`Business cover updated. ID: ${id}`); } if (action === 'delete') { const db = load(); const id = args[1] || db.id; if (!id) return m.reply('No saved cover ID.'); ensure(bot.sock, 'removeCoverPhoto'); await bot.sock.removeCoverPhoto(id); save({}); return m.reply('Business cover removed.'); } if (action === 'get') { ensure(bot.sock, 'query'); const result = await bot.sock.query({ tag: 'iq', attrs: { to: '@s.whatsapp.net', type: 'get', xmlns: 'w:biz' }, content: [{ tag: 'business_profile', attrs: { v: '3' }, content: [{ tag: 'cover_photo', attrs: {} }] }] }); const profile = result?.content?.find((n) => n?.tag === 'business_profile'); const cover = profile?.content?.find((n) => n?.tag === 'cover_photo'); const url = cover?.attrs?.url; return url ? bot.sock.sendMessage(m.chat, { image: { url }, caption: 'WhatsApp Business cover' }, { quoted: m }) : m.reply('No cover photo found.'); } return m.reply(`Usage: ${bot.prefix}bizcover set|get|delete`); } catch (error) { return m.reply(`Business cover failed: ${error.message}`); } } };

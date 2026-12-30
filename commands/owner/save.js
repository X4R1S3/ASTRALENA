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

const fs = require('fs'); const path = require('path'); const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..'); const dir = path.join(PROJECT_ROOT, 'downloads/saved');
const { CAPTION } = require('../../lib/captionEngine');
module.exports = { name: 'save', aliases: ['download', 'savemedia'], category: 'owner',
    reactions: { start: '😄' }, ownerOnly: true, execute: async (sock, m, { reply }) => { if (!m.quoted?.download) return reply('Reply to media to save it.'); try { const buffer = await m.quoted.download(); const type = m.quoted.mtype || 'file'; const ext = type.includes('image') ? 'jpg' : type.includes('video') ? 'mp4' : type.includes('audio') ? 'mp3' : type.includes('sticker') ? 'webp' : 'bin'; fs.mkdirSync(dir, { recursive: true }); const name = `save_${Date.now()}.${ext}`; fs.writeFileSync(path.join(dir, name), buffer); return reply(`Media saved: ${name}`); } catch (error) { return reply(`Save failed: ${error.message}`); } } };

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
module.exports = { name: 'savestatus', aliases: ['ss'], category: 'owner',
    reactions: { start: '😁' }, ownerOnly: true, execute: async (sock, m, { reply }) => { if (!m.quoted?.download) return reply('Reply to a status media message.'); try { const media = await m.quoted.download(); const type = m.quoted.mtype || 'imageMessage'; const payload = type.includes('video') ? { video: media } : type.includes('audio') ? { audio: media, mimetype: 'audio/ogg; codecs=opus' } : type.includes('sticker') ? { sticker: media } : { image: media, caption: m.quoted.caption || '' }; await sock.sendMessage(m.chat, payload, { quoted: m }); return reply('Status saved and sent here.'); } catch (error) { return reply(`Status save failed: ${error.message}`); } } };

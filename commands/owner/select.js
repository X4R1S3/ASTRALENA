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
module.exports = { name: 'select', aliases: ['list', 'listmsg'], category: 'owner',
    reactions: { start: '😅' }, ownerOnly: true, execute: async (sock, m, { args, reply }) => { const parts = args.join(' ').split('|').map(x => x.trim()); if (parts.length < 6) return reply('Usage: .select title | description | button | section | option | id'); const [title, description, buttonText, sectionTitle] = parts; const rows = []; for (let i = 4; i + 1 < parts.length; i += 2) rows.push({ title: parts[i], rowId: parts[i + 1] }); if (!rows.length) return reply('Add at least one option.'); try { await sock.sendMessage(m.chat, { text: description, title, buttonText, sections: [{ title: sectionTitle, rows }] }, { quoted: m }); } catch (error) { return reply(`Select failed: ${error.message}`); } } };

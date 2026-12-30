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
const { CAPTION } = require('../../lib/captionEngine');

const DB = path.join(__dirname, '../../database/antidelete.json');

if (!fs.existsSync(DB)) fs.writeFileSync(DB, JSON.stringify({ enabled: false, mode: 'dm' }, null, 2));

const getDB = () => {
    try { return JSON.parse(fs.readFileSync(DB, 'utf8')); }
    catch { return { enabled: false, mode: 'dm' }; }
};
const saveDB = (data) => fs.writeFileSync(DB, JSON.stringify(data, null, 2));

module.exports = {
    name: 'antidelete',
    aliases: ['deletedetect'],
    category: 'tools',
    reactions: { start: '😂' },
    desc: 'Resend deleted messages (text + media) to your DM or back to the same chat',

    execute: async (sock, m, { args, reply }) => {
        const db   = getDB();
        const sub  = args[0]?.toLowerCase();
        const sub2 = args[1]?.toLowerCase();

        if (!sub) {
            const status = db.enabled ? 'ON' : 'OFF';
            const mode   = db.mode || 'dm';
            return reply(
                `╭─❍ *ANTI-DELETE* 𓉤\n` +
                `│ Status : *${status}*\n` +
                `│ Send to : *${mode.toUpperCase()}*\n` +
                `│\n` +
                `│ Commands:\n` +
                `│ .antidelete on\n` +
                `│ .antidelete off\n` +
                `│ .antidelete mode dm\n` +
                `│ .antidelete mode chat\n` +
                `╰────────────────`
            );
        }

        if (sub === 'on') {
            db.enabled = true;
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Anti-delete ENABLED for all chats`');
        }

        if (sub === 'off') {
            db.enabled = false;
            saveDB(db);
            return reply('`⟁⃝✘ Anti-delete DISABLED`');
        }

        if (sub === 'mode') {
            if (!sub2 || !['dm', 'chat'].includes(sub2)) {
                return reply('_⚉ Use .antidelete mode dm or .antidelete mode chat_');
            }
            db.mode = sub2;
            saveDB(db);
            return reply(
                sub2 === 'dm'
                    ? '`—͟͟͞͞𖣘 Deleted messages → sent to your DM`'
                    : '`—͟͟͞͞𖣘 Deleted messages → sent back to the same chat`'
            );
        }

        reply('_⚉ Unknown. Use .antidelete on/off or .antidelete mode dm/chat_');
    }
};

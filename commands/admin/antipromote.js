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

module.exports = {
    name: 'antipromote',
    aliases: ['apromote'],
    category: 'admin',
    reactions: { start: '🤔' },
    description: 'Undo promotions made by anyone except the owner/mods/bot',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const groupId = m.chat;
        const sub     = args[0]?.toLowerCase();
        const dbPath  = './database/antipromote.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch { db = {}; }
        fs.ensureDirSync('./database');
        if (!db[groupId]) db[groupId] = { enabled: false };
        const s    = db[groupId];
        const save = () => fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

        if (!sub || sub === 'status') return await m.reply(
`antipromote status\nStatus: ${s.enabled ? 'ON' : 'OFF'}\n\nWhen someone else promotes a member, that member is demoted again.\n\nUsage:\n${bot.prefix}antipromote on/off`);

        if (sub === 'on')  { s.enabled = true;  save(); return await m.reply('Anti-Promote enabled.'); }
        if (sub === 'off') { s.enabled = false; save(); return await m.reply('Anti-Promote disabled.'); }
        return await m.reply(`Unknown option. Use ${bot.prefix}antipromote status`);
    }
};

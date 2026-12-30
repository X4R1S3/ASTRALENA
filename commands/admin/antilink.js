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

const antiMute = require('../../lib/antiMute');
const fs = require('fs-extra');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'antilink',
    aliases: ['antil'],
    category: 'admin',
    reactions: { start: '🥰' },
    description: 'Configure anti-link protection',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        if (await antiMute.handle(bot, m, args, 'antilink', 'Anti-Link', { enabled: true })) return;
        const groupId = m.chat;
        const sub     = args[0]?.toLowerCase();
        const dbPath  = './database/antilink.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch { db = {}; }
        fs.ensureDirSync('./database');
        if (!db[groupId]) db[groupId] = { enabled: true, action: bot.config.antiLink?.action || 'warn', maxWarns: bot.config.antiLink?.maxWarns || 3 };
        const s    = db[groupId];
        const save = () => fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

        if (!sub || sub === 'status') return await m.reply(
`antilink status
Status: ${s.enabled !== false ? 'ON' : 'OFF'}
Action: ${antiMute.label(s, 'warn')}${antiMute.sched(s)}
MaxWarns: ${s.maxWarns||3}

Usage:
${bot.prefix}antilink on/off
${bot.prefix}antilink delete
${bot.prefix}antilink kick
${bot.prefix}antilink warn [1-3]${antiMute.usage(bot.prefix, 'antilink')}`);

        if (sub === 'on')     { s.enabled = true;  save(); return await m.reply('Anti-Link enabled.'); }
        if (sub === 'off')    { s.enabled = false; save(); return await m.reply('Anti-Link disabled.'); }
        if (sub === 'delete') { s.action = 'delete'; save(); return await m.reply('Action set to DELETE. Links deleted immediately.'); }
        if (sub === 'kick')   { s.action = 'kick';   save(); return await m.reply('Action set to KICK. User kicked immediately for links.'); }
        if (sub === 'warn') {
            const n = parseInt(args[1]);
            if (!n || n < 1 || n > 3) return await m.reply(`Usage: ${bot.prefix}antilink warn [1-3]\nMax warnings allowed is 3.`);
            s.action = 'warn'; s.maxWarns = n; save();
            return await m.reply(`Action set to WARN. Max ${n} warnings before kick.`);
        }
        return await m.reply(`Unknown option. Use ${bot.prefix}antilink status`);
    }
};

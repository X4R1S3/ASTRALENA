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
    name: 'antivv',
    aliases: ['avv', 'novv'],
    category: 'admin',
    reactions: { start: '🤯' },
    description: 'Delete view-once messages in this group (delete / warn / kick)',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        if (await antiMute.handle(bot, m, args, 'antivv', 'Anti-ViewOnce', {})) return;
        const groupId = m.chat;
        const sub     = args[0]?.toLowerCase();
        const dbPath  = './database/antivv.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch { db = {}; }
        fs.ensureDirSync('./database');
        if (!db[groupId]) db[groupId] = { enabled: false, action: 'warn', maxWarns: 3 };
        const s    = db[groupId];
        const save = () => fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

        if (!sub || sub === 'status') return await m.reply(
`antivv status
Status: ${s.enabled ? 'ON' : 'OFF'}
Action: ${antiMute.label(s, 'warn')}${antiMute.sched(s)}
MaxWarns: ${s.maxWarns||3}

Deletes any view-once photo, video, voice note or text sent by a non-admin member (all wrappers detected; replying to a view-once is ignored).\nTo copy view-once media to yourself instead, use ${bot.prefix}autovv.

Usage:
${bot.prefix}antivv on/off
${bot.prefix}antivv delete
${bot.prefix}antivv kick
${bot.prefix}antivv warn [1-3]${antiMute.usage(bot.prefix, 'antivv')}`);

        if (sub === 'on')     { s.enabled = true;  save(); return await m.reply('Anti-ViewOnce enabled.'); }
        if (sub === 'off')    { s.enabled = false; save(); return await m.reply('Anti-ViewOnce disabled.'); }
        if (sub === 'delete') { s.action = 'delete'; save(); return await m.reply('Action set to DELETE. Those messages are deleted immediately.'); }
        if (sub === 'kick')   { s.action = 'kick';   save(); return await m.reply('Action set to KICK. User kicked immediately.'); }
        if (sub === 'warn') {
            const n = parseInt(args[1]);
            if (!n || n < 1 || n > 3) return await m.reply(`Usage: ${bot.prefix}antivv warn [1-3]\nMax warnings allowed is 3.`);
            s.action = 'warn'; s.maxWarns = n; save();
            return await m.reply(`Action set to WARN. Max ${n} warnings before kick.`);
        }
        return await m.reply(`Unknown option. Use ${bot.prefix}antivv status`);
    }
};


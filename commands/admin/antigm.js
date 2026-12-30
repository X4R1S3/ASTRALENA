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
const fs   = require('fs-extra');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');


const DB    = path.join(PROJECT_ROOT, 'database/antigroupmention.json');
const readDB = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

module.exports = {
    name: 'antigm',
    aliases: ['antigroupmention', 'antistatusmentiongroup'],
    category: 'admin',
    reactions: { start: '🤩' },
    description: 'Configure anti-group-mention: stop members from mentioning this group in their status',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        if (await antiMute.handle(bot, m, args, 'antigroupmention', 'Anti-Group-Mention', {})) return;
        const jid = m.chat;
        const a0  = (args[0] || '').toLowerCase();
        const a1  = (args[1] || '').toLowerCase();
        const db  = readDB();
        const cfg = db[jid] || { enabled: false, action: 'warn', maxWarns: 3 };

        if (!a0 || a0 === 'status') {
            return m.reply(
`🔒 *Anti Group Mention*

❏◦ Status: \`${cfg.enabled ? '✅ ON' : '❌ OFF'}\`
❏◦ Action: *${antiMute.label(cfg, 'warn')}${antiMute.sched(cfg)}*
❏◦ Max Warns: *${cfg.maxWarns || 3}* (warn mode only)

*Commands:*
${bot.prefix}antigm on / off
${bot.prefix}antigm action warn / kick / delete
${bot.prefix}antigm maxwarns [1-3]
${bot.prefix}antigm mute [time]  (mute instead: 10m, 1h, 1d)
${bot.prefix}antigm sch -mute 2am to 6am daily

_Detects when members mention this group in their WhatsApp status and takes the configured action._`
            );
        }

        if (a0 === 'on' || a0 === 'off') {
            db[jid] = { ...cfg, enabled: a0 === 'on' };
            saveDB(db);
            return m.reply(a0 === 'on'
                ? '✅ Anti Group Mention *ENABLED* — members who mention this group in their status will be actioned.'
                : '❌ Anti Group Mention *DISABLED*.');
        }

        if (a0 === 'action') {
            if (!['warn', 'kick', 'delete'].includes(a1)) {
                return m.reply(`Usage: ${bot.prefix}antigm action warn|kick|delete`);
            }
            db[jid] = { ...cfg, action: a1 };
            saveDB(db);
            return m.reply(`✅ Action set to *${a1.toUpperCase()}*.`);
        }

        if (a0 === 'warn') {
            const n = parseInt(a1);
            if (!n || n < 1 || n > 3) return m.reply(`Usage: ${bot.prefix}antigm warn [1-3]\nMax warnings allowed is 3.`);
            db[jid] = { ...cfg, action: 'warn', maxWarns: n };
            saveDB(db);
            return m.reply(`✅ Action set to WARN. Max ${n} warnings before kick.`);
        }

        if (a0 === 'maxwarns') {
            const n = parseInt(a1);
            if (!n || n < 1 || n > 3) return m.reply(`Usage: ${bot.prefix}antigm maxwarns [1-3]\nMax warnings allowed is 3.`);
            db[jid] = { ...cfg, maxWarns: n };
            saveDB(db);
            return m.reply(`✅ Max warns set to *${n}*.`);
        }

        return m.reply(`Unknown option. Try ${bot.prefix}antigm status.`);
    }
};

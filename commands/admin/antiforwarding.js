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
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');

const DB_PATH = path.join(__dirname, '../../database/antiforwarding.json');

function loadDB() {
    try {
        if (fs.existsSync(DB_PATH)) return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    } catch {}
    return {};
}

function saveDB(db) {
    fs.ensureDirSync(path.dirname(DB_PATH));
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

module.exports = {
    name: 'antiforwarding',
    alias: ['af', 'antiforward'],
    desc: 'Block forwarded messages',
    category: 'Admin',
    reactions: { start: '😎' },
    groupOnly: true,
    adminOnly: true,

    execute: async (sock, m, { args, reply, prefix }) => {
        if (await antiMute.handle(args.bot || sock, m, args, 'antiforwarding', 'Anti-Forwarding', {})) return;
        const db = loadDB();
        const groupId = m.chat;
        if (!db[groupId]) db[groupId] = { enabled: false, action: 'warn', maxWarns: 3 };

        const sub  = (args[0] || '').toLowerCase();
        const rest = args.slice(1).join(' ').trim();

        if (!sub) {
            const status = db[groupId].enabled ? 'ON' : 'OFF';
            const action = antiMute.label(db[groupId], 'warn');
            return reply(
                `╭─❍ *ANTI-FORWARDING*\n` +
                `│ Status   : *${status}*\n` +
                `│ Action   : *${action}*\n` +
                (antiMute.schedText(db[groupId]) ? `│ ${antiMute.schedText(db[groupId])}\n` : '') +
                `│ Warnings : ${db[groupId].maxWarns || 3}\n` +
                `│\n` +
                `│ Commands:\n` +
                `│ .antiforwarding on\n` +
                `│ .antiforwarding off\n` +
                `│ .antiforwarding delete\n` +
                `│ .antiforwarding kick\n` +
                `│ .antiforwarding warn [1-3]\n` +
                `│ .antiforwarding action delete|warn|kick\n` +
                `│ .antiforwarding mute [time]\n` +
                `│ .antiforwarding sch -mute 2am to 6am daily\n` +
                `╰────────────────`
            );
        }

        if (sub === 'on') {
            db[groupId].enabled = true;
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Anti-Forwarding ENABLED`');
        }

        if (sub === 'off') {
            db[groupId].enabled = false;
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Anti-Forwarding DISABLED`');
        }

        if (sub === 'delete') {
            db[groupId].action = 'delete';
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Action set to: DELETE`');
        }
        if (sub === 'kick') {
            db[groupId].action = 'kick';
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Action set to: KICK`');
        }

        if (sub === 'warn') {
            const n = parseInt(args[1]);
            if (!n || n < 1 || n > 3) return reply(`\`✘ Usage: ${prefix || '.'}antiforwarding warn [1-3]\nMax warnings allowed is 3.\``);
            db[groupId].action = 'warn';
            db[groupId].maxWarns = n;
            saveDB(db);
            return reply(`\`—͟͟͞͞𖣘 Action set to WARN. Max ${n} warnings before kick.\``);
        }

        if (sub === 'action') {
            const newAction = rest.toLowerCase();
            if (!['delete', 'warn', 'kick'].includes(newAction)) {
                return reply('`✘ Action must be: delete, warn, or kick`');
            }
            db[groupId].action = newAction;
            saveDB(db);
            return reply(`\`—͟͟͞͞𖣘 Action set to: ${newAction.toUpperCase()}\``);
        }

        return reply('`✘ Invalid sub-command`');
    }
};

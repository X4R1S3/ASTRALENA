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

const DB_PATH = path.join(__dirname, '../../database/antiword.json');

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
    name: 'antiword',
    alias: ['bw', 'bannedwords'],
    desc: 'Manage banned words in the group',
    category: 'Admin',
    reactions: { start: '😡' },
    groupOnly: true,
    adminOnly: true,

    execute: async (sock, m, { args, reply, prefix }) => {
        if (await antiMute.handle(args.bot || sock, m, args, 'antiword', 'Anti-Word', {})) return;
        const db = loadDB();
        const groupId = m.chat;
        if (!db[groupId]) db[groupId] = { enabled: false, words: [], action: 'warn', maxWarns: 3 };

        const sub  = (args[0] || '').toLowerCase();
        const rest = args.slice(1).join(' ').trim();

        if (!sub) {
            const status = db[groupId].enabled ? 'ON' : 'OFF';
            const action = antiMute.label(db[groupId], 'warn');
            const words = db[groupId].words || [];
            return reply(
                `╭─❍ *ANTI-WORD*\n` +
                `│ Status   : *${status}*\n` +
                `│ Action   : *${action}*\n` +
                (antiMute.schedText(db[groupId]) ? `│ ${antiMute.schedText(db[groupId])}\n` : '') +
                `│ Warnings : ${db[groupId].maxWarns || 3}\n` +
                `│ Words    : ${words.length}\n` +
                `│\n` +
                `│ Commands:\n` +
                `│ .antiword on\n` +
                `│ .antiword off\n` +
                `│ .antiword delete\n` +
                `│ .antiword kick\n` +
                `│ .antiword warn [1-3]\n` +
                `│ .antiword action delete|warn|kick\n` +
                `│ .antiword mute [time]\n` +
                `│ .antiword sch -mute 2am to 6am daily\n` +
                `│ .antiword add <word>\n` +
                `│ .antiword remove <word>\n` +
                `│ .antiword list\n` +
                `│ .antiword clear\n` +
                `╰────────────────`
            );
        }

        if (sub === 'on') {
            db[groupId].enabled = true;
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Anti-Word ENABLED`');
        }

        if (sub === 'off') {
            db[groupId].enabled = false;
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 Anti-Word DISABLED`');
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
            if (!n || n < 1 || n > 3) return reply(`\`✘ Usage: ${prefix || '.'}antiword warn [1-3]\nMax warnings allowed is 3.\``);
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

        if (sub === 'add') {
            if (!rest) return reply('`✘ Provide a word to add`');
            const word = rest.toLowerCase();
            if (db[groupId].words.includes(word)) return reply('`✘ Word already in list`');
            db[groupId].words.push(word);
            saveDB(db);
            return reply(`\`—͟͟͞͞𖣘 Word added: "${word}"\``);
        }

        if (sub === 'remove') {
            if (!rest) return reply('`✘ Provide a word to remove`');
            const word = rest.toLowerCase();
            if (!db[groupId].words.includes(word)) return reply('`✘ Word not in list`');
            db[groupId].words = db[groupId].words.filter(w => w !== word);
            saveDB(db);
            return reply(`\`—͟͟͞͞𖣘 Word removed: "${word}"\``);
        }

        if (sub === 'list') {
            const words = db[groupId].words || [];
            if (!words.length) return reply('`✘ No banned words yet`');
            return reply('`Banned words:\n' + words.map((w, i) => `${i + 1}. ${w}`).join('\n') + '`');
        }

        if (sub === 'clear') {
            db[groupId].words = [];
            saveDB(db);
            return reply('`—͟͟͞͞𖣘 All banned words cleared`');
        }

        return reply('`✘ Invalid sub-command`');
    }
};
                               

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
const { CAPTION } = require('../../lib/captionEngine');
const fs = require('fs-extra');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../database/antigcstatus.json');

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
    name: 'antigcstatus',
    aliases: ['nogcstatus', 'blockgcstatus', 'agcs'],
    description: 'Prevent members from posting to the group status feed',
    category: 'admin',
    reactions: { start: '🧐' },
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        if (await antiMute.handle(bot, m, args, 'antigcstatus', 'Anti-Group-Status', {})) return;
        const db = loadDB();
        const groupId = m.chat;
        if (!db[groupId]) db[groupId] = { enabled: false, action: 'warn', maxWarns: 3 };

        const sub  = (args[0] || '').toLowerCase();
        const rest = args.slice(1).join(' ').trim();

        if (!sub || sub === 'status') {
            const status = db[groupId].enabled ? 'ON' : 'OFF';
            const action = antiMute.label(db[groupId], 'warn');
            return m.reply(
                `📊 *Anti-Group-Status Settings*\n\n` +
                `Status : *${status}*\n` +
                `Action : *${action}*\n` +
                (antiMute.schedText(db[groupId]) ? `${antiMute.schedText(db[groupId])}\n` : '') +
                `Warnings: ${db[groupId].maxWarns || 3}\n\n` +
                `*Usage:*\n` +
                `• \`${bot.prefix}antigcstatus on\`\n` +
                `• \`${bot.prefix}antigcstatus off\`\n` +
                `• \`${bot.prefix}antigcstatus delete\`\n` +
                `• \`${bot.prefix}antigcstatus kick\`\n` +
                `• \`${bot.prefix}antigcstatus warn [1-3]\`\n` +
                `• \`${bot.prefix}antigcstatus mute [time]\`\n` +
                `• \`${bot.prefix}antigcstatus sch -mute 2am to 6am daily\`\n` +
                `• \`${bot.prefix}antigcstatus action delete|warn|kick\`\n` +
                `• \`${bot.prefix}antigcstatus status\``
            );
        }

        if (sub === 'on') {
            db[groupId].enabled = true;
            saveDB(db);
            return m.reply('✅ *Anti-Group-Status Enabled*\n\nGroup status posts by members will now be handled per the current action (default: warn).');
        }

        if (sub === 'off') {
            db[groupId].enabled = false;
            saveDB(db);
            return m.reply('❌ *Anti-Group-Status Disabled*\n\nMembers can now post to group status freely.');
        }

        if (sub === 'delete') {
            db[groupId].action = 'delete';
            saveDB(db);
            return m.reply('✅ Action set to: *DELETE*');
        }
        if (sub === 'kick') {
            db[groupId].action = 'kick';
            saveDB(db);
            return m.reply('✅ Action set to: *KICK*');
        }

        if (sub === 'warn') {
            const n = parseInt(args[1]);
            if (!n || n < 1 || n > 3) return m.reply(`✘ Usage: ${bot.prefix}antigcstatus warn [1-3]\nMax warnings allowed is 3.`);
            db[groupId].action = 'warn';
            db[groupId].maxWarns = n;
            saveDB(db);
            return m.reply(`✅ Action set to WARN. Max ${n} warnings before kick.`);
        }

        if (sub === 'action') {
            const newAction = rest.toLowerCase();
            if (!['delete', 'warn', 'kick'].includes(newAction)) {
                return m.reply('✘ Action must be: delete, warn, or kick');
            }
            db[groupId].action = newAction;
            saveDB(db);
            return m.reply(`✅ Action set to: *${newAction.toUpperCase()}*`);
        }

        return m.reply('✘ Invalid sub-command. Use: on, off, action delete|warn|kick, status');
    },
};
                   

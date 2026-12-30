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

const tz = require('../../lib/timezone');
const fs = require('fs-extra');
const { getTarget } = require('../../lib/getTarget');
const { getQuoted } = require('../../lib/getQuoted');
const { CAPTION } = require('../../lib/captionEngine');

const WARN_PATH  = './database/warnings.json';
const MAX_WARNS  = 3;

function loadDB() {
    try { return JSON.parse(fs.readFileSync(WARN_PATH, 'utf8')); } catch { return {}; }
}
function saveDB(db) {
    fs.ensureDirSync('./database');
    fs.writeFileSync(WARN_PATH, JSON.stringify(db, null, 2));
}
function nigerianTime() {
    return new Date().toLocaleString('en-NG', {
        timeZone: tz.get(),
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });
}

module.exports = {
    name: 'warn',
    aliases: ['w'],
    category: 'admin',
    reactions: { start: '🐹' },
    description: 'Warn a user. Tag or reply to their message. .warn @user <reason>',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m);
        if (!target) return await m.reply(`Tag a user or reply to their message.\nExample: ${bot.prefix}warn @user spamming links`);

        if (target === m.sender.replace(/:[0-9]+@/, '@')) {
            return await m.reply('❌ You cannot warn yourself.');
        }

        if (bot.permission.isBotSelf(target)) {
            return await m.reply('❌ I can\'t warn myself.');
        }
        if (bot.permission.isOwner(target)) {
            return await m.reply('❌ The owner can\'t be warned.');
        }

        const reason = args.filter(a => !a.startsWith('@')).join(' ').trim() || 'Reason not specified';

        const issuerNum  = m.sender.replace(/:[0-9]+@/, '@').split('@')[0];
        const issuerName = m.pushName || issuerNum;
        const time       = nigerianTime();

        const db  = loadDB();
        const key = `${m.chat}_${target}`;

        if (!db[key] || typeof db[key] === 'number') {
            db[key] = { count: typeof db[key] === 'number' ? db[key] : 0, history: [] };
        }

        db[key].count++;
        db[key].history.push({ reason, issuer: m.sender, issuerName, time });
        const count = db[key].count;

        const quoted = getQuoted(bot, m);
        if (quoted?.key) {
            try { await bot.sock.sendMessage(m.chat, { delete: quoted.key }); } catch {}
        }

        if (count >= MAX_WARNS) {
            db[key] = { count: 0, history: [] };
            saveDB(db);
            await bot.sock.groupParticipantsUpdate(m.chat, [target], 'remove').catch(() => {});
            return await bot.sendMessage(m.chat, {
                text: `⛔ @${target.split('@')[0]} has been removed after reaching ${MAX_WARNS}/${MAX_WARNS} warnings.\nLast reason: ${reason}`,
                mentions: [target]
            });
        }

        saveDB(db);

        await bot.sendMessage(m.chat, {
            text:
`⚠️ *WARNING ${count}/${MAX_WARNS}*
👤 User: @${target.split('@')[0]}
📝 Reason: ${reason}
🛡 Issued by: ${issuerName}
🕐 Time: ${time}

${MAX_WARNS - count} warning(s) left before removal.`,
            mentions: [target]
        });
    }
};

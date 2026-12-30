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

const DB_PATH = './database/botToggle.json';
const readDB  = () => { try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { return {}; } };
const saveDB  = (d) => { fs.ensureDirSync('./database'); fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2)); };

module.exports = {
    name: 'bot',
    aliases: ['botswitch', 'gcbot'],
    category: 'owner',
    reactions: { start: '💎' },
    description: 'Turn the bot completely on/off for this group. When off, nothing works here — no commands, no moderation, nothing — except .bot on.',
    ownerOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const groupId = m.chat;
        const sub     = (args[0] || '').toLowerCase();
        const db      = readDB();
        if (!db[groupId]) db[groupId] = { enabled: true };
        const s = db[groupId];

        if (!sub || sub === 'status') {
            return m.reply(`bot set to ${s.enabled !== false ? 'on' : 'off'}`);
        }

        if (sub === 'on') {
            s.enabled = true;
            saveDB(db);
            return m.reply('bot set to on');
        }

        if (sub === 'off') {
            s.enabled = false;
            saveDB(db);
            return m.reply('bot set to off');
        }

        return m.reply(`Usage:\n${bot.prefix}bot on\n${bot.prefix}bot off\n${bot.prefix}bot status`);
    }
};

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
    name: 'addnote',
    aliases: ['savenote', 'setnote'],
    category: 'general',
    reactions: { start: '🐓' },
    description: 'Save a note with a keyword',

    async execute(bot, m, args) {
        if (args.length < 2) return await m.reply(`Usage: ${bot.prefix}addnote <name> <text>\nExample: ${bot.prefix}addnote rules No spam!\nGet it: ${bot.prefix}getnote rules`);
        const noteName = args[0].toLowerCase();
        const noteText = args.slice(1).join(' ');
        const chatId   = m.chat;
        const dbPath   = './database/notes.json';
        let db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        if (!db[chatId]) db[chatId] = {};
        db[chatId][noteName] = { text: noteText, savedBy: m.sender, savedAt: Date.now() };
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
        await m.reply(`Note saved: ${noteName}\nGet it anytime with: ${bot.prefix}getnote ${noteName}`);
    }
};

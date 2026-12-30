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
    name: 'getnote',
    aliases: ['note', '#'],
    category: 'general',
    reactions: { start: '🌻' },
    description: 'Retrieve a saved note by name',

    async execute(bot, m, args) {
        if (!args[0]) return await m.reply(`Usage: ${bot.prefix}getnote <name>\nSee all notes: ${bot.prefix}listnote`);
        const noteName = args[0].toLowerCase();
        const chatId   = m.chat;
        const dbPath   = './database/notes.json';
        let db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        const note = db[chatId]?.[noteName];
        if (!note) return await m.reply(`Note ${noteName} not found.\nSee all notes: ${bot.prefix}listnote`);
        await m.reply(`${noteName.toUpperCase()}\n\n${note.text}`);
    }
};

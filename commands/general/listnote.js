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
    name: 'listnote',
    aliases: ['notes', 'allnotes'],
    category: 'general',
    reactions: { start: '🌟' },
    description: 'List all saved notes in this chat',

    async execute(bot, m, args) {
        const chatId = m.chat;
        const dbPath = './database/notes.json';
        let db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        const chatNotes = db[chatId];
        if (!chatNotes || Object.keys(chatNotes).length === 0) return await m.reply(`No notes saved here yet.\nAdd one: ${bot.prefix}addnote <name> <text>`);
        const entries = Object.entries(chatNotes);
        let text = `Notes (${entries.length}):\n`;
        entries.forEach(([name, data], i) => {
            const preview = data.text.length > 40 ? data.text.slice(0, 40) + '...' : data.text;
            text += `${i+1}. ${name} - ${preview}\n`;
        });
        text += `\nGet a note: ${bot.prefix}getnote <name>\nAdd a note: ${bot.prefix}addnote <name> <text>`;
        await m.reply(text);
    }
};

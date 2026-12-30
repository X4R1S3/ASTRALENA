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
    name: 'delnote',
    aliases: ['deletenote', 'removenote'],
    category: 'general',
    reactions: { start: '🐇' },
    description: 'Delete a saved note',
    adminOnly: true,

    async execute(bot, m, args) {
        if (!args[0]) return await m.reply(`Usage: ${bot.prefix}delnote <name>\nExample: ${bot.prefix}delnote rules`);
        const noteName = args[0].toLowerCase();
        const chatId   = m.chat;
        const dbPath   = './database/notes.json';
        let db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        if (!db[chatId]?.[noteName]) return await m.reply(`Note ${noteName} not found.`);
        delete db[chatId][noteName];
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
        await m.reply(`Note ${noteName} deleted.`);
    }
};

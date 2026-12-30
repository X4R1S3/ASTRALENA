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
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');
const DB_PATH = path.join(PROJECT_ROOT, 'database', 'sticker_cmds.json');

module.exports = {
    name: 'listcmd',
    aliases: ['stickerlist'],
    category: 'bot',
    reactions: { start: '😡' },
    description: 'List all sticker-linked commands',

    async execute(bot, m, args) {
        let db = {};
        try { db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch {}
        const entries = Object.entries(db);
        if (entries.length === 0) return await m.reply(`No sticker commands set yet.\nAdd one: reply a sticker then type ${bot.prefix}setcmd <command>`);
        let text = 'Sticker commands:\n';
        entries.forEach(([id, data], i) => { text += `${i+1}. ${bot.prefix}${data.command}\n`; });
        text += `\nTotal: ${entries.length}\nRemove: reply sticker then type ${bot.prefix}delcmd`;
        await m.reply(text);
    }
};

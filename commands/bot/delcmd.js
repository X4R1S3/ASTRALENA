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
    name: 'delcmd',
    aliases: [],
    category: 'bot',
    reactions: { start: '😴' },
    description: 'Reply a sticker with .delcmd to remove its linked command',

    async execute(bot, m, args) {
        const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage || m.msg?.contextInfo?.quotedMessage;
        if (!quoted?.stickerMessage) return await m.reply(`Reply to a sticker to unlink it.\nUsage: reply a sticker then type ${bot.prefix}delcmd`);

        const sha256 = quoted.stickerMessage.fileSha256;
        if (!sha256) return await m.reply('Could not read sticker ID.');
        const stickerId = (Buffer.isBuffer(sha256) || sha256 instanceof Uint8Array
            ? Buffer.from(sha256)
            : Buffer.from(sha256, 'base64')).toString('base64');

        let db = {};
        try { db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch {}
        if (!db[stickerId]) return await m.reply('This sticker has no command linked to it.');

        const removed = db[stickerId].command;
        delete db[stickerId];
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
        await m.reply(`Sticker unlinked from ${bot.prefix}${removed}.`);
    }
};

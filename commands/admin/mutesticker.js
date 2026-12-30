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

const fs   = require('fs-extra');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');

const { parseTime, humanize, schedule, cancel } = require('../../lib/mute-core');

const DB_PATH = path.join(PROJECT_ROOT, 'database/blockedstickers.json');
const readDB  = () => { try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { return {}; } };
const saveDB  = (d) => { fs.ensureDirSync(path.dirname(DB_PATH)); fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2)); };

module.exports = {
    name: 'mutesticker',
    aliases: ['stickerban', 'bansticker'],
    category: 'admin',
    reactions: { start: '😼' },
    description: 'Ban a specific sticker (not a user) — reply to it with .blocksticker [1h] [after 2h]. ' +
                 'It gets auto-deleted every time anyone sends it again.\n' +
                 '.blocksticker list — .blocksticker clear',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();
        const db  = readDB();
        if (!db[m.chat]) db[m.chat] = [];

        if (sub === 'list') {
            if (!db[m.chat].length) return m.reply('No stickers are blocked in this group.');
            return m.reply(`\`\`\`\n${db[m.chat].filter((e) => !e.startsWith('v:')).length} sticker transmission(s) are currently blocked in this group.\n\`\`\``);
        }

        if (sub === 'clear') {
            cancel({ type: 'blockSticker', chat: m.chat });
            cancel({ type: 'unblockSticker', chat: m.chat });
            db[m.chat] = [];
            saveDB(db);
            return m.reply('🧹 Cleared every blocked sticker for this group.');
        }

        const ctx = m.contextInfo || m.msg?.contextInfo || {};
        const quotedSticker = ctx.quotedMessage?.stickerMessage;
        if (!quotedSticker) {
            return m.reply(`\`\`\`\nSticker interception protocol\nReply to a sticker with ${bot.prefix}blocksticker [1h] [after 2h] to block it.\nIt will be deleted every time anyone sends it again.\n\`\`\``);
        }

        const id = quotedSticker.fileSha256 || quotedSticker.fileEncSha256;
        if (!id) return m.reply("❌ Couldn't read that sticker's hash. Please try replying to it again.");
        const hash = Buffer.from(id).toString('base64');

        const joined      = args.join(' ');
        const isAfterMode  = /\bafter\b/i.test(joined);
        const timeStr      = joined.replace(/\bafter\b/i, '').trim();
        const ms           = timeStr ? parseTime(timeStr) : null;

        if (timeStr && !ms) return m.reply('⚠️ Bad duration. Use: 10m 1h 6h 1d 7d etc.');

        if (isAfterMode && ms) {
            cancel({ type: 'blockSticker', chat: m.chat, target: hash });
            schedule({ type: 'blockSticker', chat: m.chat, target: hash, expiresAt: Date.now() + ms, mutedBy: m.sender });
            return m.reply(`\`\`\`\nSticker transmission scheduled for interception in ${humanize(ms)}.\n\`\`\``);
        }

        if (db[m.chat].includes(hash)) {
            return m.reply('This sticker transmission is already blocked.');
        }

        db[m.chat].push(hash);
        try {
            const { downloadContentFromMessage } = require('../../lib/baileys');
            const chunks = [];
            for await (const chunk of await downloadContentFromMessage(quotedSticker, 'sticker')) chunks.push(chunk);
            db[m.chat].push(await require('../../lib/stickerPrint').stickerPrint(Buffer.concat(chunks)));
        } catch (e) { console.error('[mutesticker]', e.message); }
        saveDB(db);

        if (ms) {
            cancel({ type: 'unblockSticker', chat: m.chat, target: hash });
            schedule({ type: 'unblockSticker', chat: m.chat, target: hash, expiresAt: Date.now() + ms, mutedBy: m.sender });
            return bot.sendMessage(m.chat, { text: `\`\`\`\nThis sticker transmission is blocked for ${humanize(ms)}.\nIt will be cleared from the restriction list when the timer ends.\n\`\`\`` });
        }

        return m.reply(`\`\`\`\nSticker transmission intercepted.\nThis sticker is now blocked in the group and will be deleted if sent again.\nUse ${bot.prefix}unblocksticker as a reply to restore it.\n\`\`\``);
    }
};

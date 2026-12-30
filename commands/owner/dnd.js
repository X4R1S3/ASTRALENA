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
const { CAPTION } = require('../../lib/captionEngine');
const DB   = './database/dnd.json';
const read = () => { try { return JSON.parse(fs.readFileSync(DB,'utf8')); } catch { return { enabled: false, customMsg: null }; } };
const save = (d) => { fs.ensureDirSync('./database'); fs.writeFileSync(DB, JSON.stringify(d,null,2)); };

module.exports = {
    name: 'dnd',
    aliases: ['donotdisturb', 'disturb'],
    category: 'owner',
    reactions: { start: '❓' },
    ownerOnly: true,
    description: 'Toggle Do Not Disturb mode — bot deletes tags/replies and warns the tagger',

    async execute(bot, m, args) {
        const db  = read();
        const sub = args[0]?.toLowerCase();

        if (!sub) {
            return await m.reply(
`🔕 *DO NOT DISTURB*

Status: *${db.enabled ? '🔴 ON' : '🟢 OFF'}*
${db.customMsg ? `Message: _${db.customMsg}_` : ''}

Usage:
${bot.prefix}dnd on
${bot.prefix}dnd off
${bot.prefix}dnd msg <custom message>`);
        }

        if (sub === 'on') {
            db.enabled = true;
            save(db);
            return await m.reply('🔕 *DND ON* — Tags and replies to you will be deleted and warned.');
        }

        if (sub === 'off') {
            db.enabled = false;
            save(db);
            return await m.reply('🔔 *DND OFF* — You can now be tagged freely.');
        }

        if (sub === 'msg') {
            const msg = args.slice(1).join(' ').trim();
            if (!msg) return await m.reply('Usage: .dnd msg <your custom message>');
            db.customMsg = msg;
            save(db);
            return await m.reply(`✅ DND message set to:\n_${msg}_`);
        }

        return await m.reply(`Usage: ${bot.prefix}dnd on/off/msg`);
    }
};

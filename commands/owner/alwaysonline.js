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


const DB    = path.join(PROJECT_ROOT, 'database/variables.json');
const readV = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveV = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

module.exports = {
    name: 'alwaysonline',
    aliases: ['setonline', 'online', 'offline'],
    category: 'owner',
    reactions: { start: '🔑' },
    description: 'Toggle always-online presence for the bot',
    ownerOnly: true,

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();

        const via = (m.cmd || '').toLowerCase();
        const forceOn  = via === 'online';
        const forceOff = via === 'offline';

        const current = bot.config.alwaysOnline || false;
        const enable  = forceOn ? true : forceOff ? false
            : (sub === 'on' || sub === 'true' || sub === '1') ? true
            : (sub === 'off' || sub === 'false' || sub === '0') ? false
            : !current;

        const vars = readV();
        vars.alwaysOnline = enable;
        saveV(vars);
        bot.config.alwaysOnline = enable;

        if (enable) {
            await bot.sock.sendPresenceUpdate('available').catch(() => {});
        } else {
            await bot.sock.sendPresenceUpdate('unavailable').catch(() => {});
        }

        await m.reply(enable
            ? '🟢 *Always Online ENABLED* — bot now appears permanently online.'
            : '⚫ *Always Online DISABLED* — bot presence follows normal activity.');
    }
};

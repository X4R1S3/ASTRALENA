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

const DB   = path.join(PROJECT_ROOT, 'database/variables.json');

const readVars = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveVars = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

module.exports = {
    name:      'aibadge',
    alias:     ['aiicon', 'setai'],
    category: 'owner',
    reactions: { start: '📝' },
    desc:      'Toggle the 🤖 AI badge on the bot\'s private-chat messages (ASTRALENA AI, DMs only)',
    ownerOnly: true,

    execute: async (bot, m, args) => {
        const current = bot.config.AI_BADGE !== undefined ? bot.config.AI_BADGE : true;
        const arg = (args[0] || '').toLowerCase();

        const isOn = (v) => v === true || v === 'true' || v === 'on' || v === 1 || v === '1';

        if (!arg) {
            return await m.reply(
                `🤖 AI Badge: *${isOn(current) ? 'ON ✅' : 'OFF ✘'}*\n\n` +
                `Only shows on private-chat (DM) messages — never in groups.\n\n` +
                `Usage: ${bot.prefix}aibadge on|off`
            );
        }

        if (!['on', 'off', 'true', 'false', '1', '0'].includes(arg)) {
            return await m.reply(`Usage: ${bot.prefix}aibadge on|off`);
        }

        const enabled = arg === 'on' || arg === 'true' || arg === '1';

        const vars = readVars();
        vars.AI_BADGE = enabled;
        saveVars(vars);

        bot.config.AI_BADGE = enabled;

        return await m.reply(
            `🤖 AI Badge turned *${enabled ? 'ON ✅' : 'OFF ✘'}*.\nTakes effect immediately on private-chat messages.`
        );
    }
};

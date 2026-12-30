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


const DB     = path.join(PROJECT_ROOT, 'database/groupEvents.json');
const readDB = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

function getWelcomeCfg(db, jid) {
    const entry = db[jid] || {};
    return {
        welcomeEnabled: entry.welcomeEnabled ?? false,
        welcome:        entry.welcome || null,
    };
}

module.exports = {
    name: 'setwelcome',
    aliases: ['welcome'],
    category: 'bot',
    reactions: { start: '🏈' },
    description: 'Set up the group welcome message',
    groupOnly: true,

    async execute(bot, m, args) {
        const jid  = m.chat;
        const a0   = (args[0] || '').toLowerCase();
        const db   = readDB();
        const cfg  = getWelcomeCfg(db, jid);
        const P    = bot.prefix;

        const save = (fields) => {
            db[jid] = Object.assign({}, db[jid] || {}, fields);
            saveDB(db);
        };

        if (!a0 || a0 === 'status') {
            return m.reply(
`👋 *Welcome Message Settings*

Status: \`${cfg.welcomeEnabled === true ? '✅ ON' : cfg.welcomeEnabled === false ? '❌ OFF' : '⚙️ Global default'}\`
Message: ${cfg.welcome ? '_Custom set_' : '_Default ASTRALENA design_'}

*Commands:*
${P}setwelcome on / off
${P}setwelcome set <message>
${P}setwelcome reset
${P}setwelcome view

*Variables:*
\`@user\` — mentions the new member
\`{group}\` — group name
\`{count}\` — total members

✐ Usage: _${P}setwelcome set Your welcome text here_
_Use @user for member name_`
            );
        }

        if (a0 === 'on')  { save({ welcomeEnabled: true  }); return m.reply('✅ Welcome message *ENABLED* for this group.'); }
        if (a0 === 'off') { save({ welcomeEnabled: false }); return m.reply('❌ Welcome message *DISABLED* for this group.'); }

        if (a0 === 'set') {
            const text = args.slice(1).join(' ').trim();
            if (!text) return m.reply(`Usage: ${P}setwelcome set <your message>\n\nVariables: @user {group} {count}`);
            save({ welcome: text, welcomeEnabled: true });
            return m.reply(`✅ *Welcome message updated and enabled!*`);
        }

        if (a0 === 'reset') {
            save({ welcome: null });
            return m.reply('🔄 Welcome message reset to default ASTRALENA design.');
        }

        if (a0 === 'view') {
            if (!cfg.welcome) return m.reply('No custom welcome set — using default ASTRALENA design.');
            return m.reply(`*Current welcome message:*\n\n${cfg.welcome}`);
        }

        return m.reply(`Unknown option. Try ${P}setwelcome status`);
    }
};

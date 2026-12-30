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

function getGoodbyeCfg(db, jid) {
    const entry = db[jid] || {};
    return {
        goodbyeEnabled: entry.goodbyeEnabled ?? false,
        goodbye:        entry.goodbye || null,
    };
}

module.exports = {
    name: 'setgoodbye',
    aliases: ['goodbye', 'farewell'],
    category: 'group',
    reactions: { start: '⚽' },
    description: 'Set up the group goodbye message',
    groupOnly: true,

    async execute(bot, m, args) {
        const jid  = m.chat;
        const a0   = (args[0] || '').toLowerCase();
        const db   = readDB();
        const cfg  = getGoodbyeCfg(db, jid);
        const P    = bot.prefix;

        const save = (fields) => {
            db[jid] = Object.assign({}, db[jid] || {}, fields);
            saveDB(db);
        };

        if (!a0 || a0 === 'status') {
            return m.reply(
`👋 *Goodbye Message Settings*

Status: \`${cfg.goodbyeEnabled === true ? '✅ ON' : cfg.goodbyeEnabled === false ? '❌ OFF' : '⚙️ Global default'}\`
Message: ${cfg.goodbye ? '_Custom set_' : '_Default ASTRALENA design_'}

*Commands:*
${P}setgoodbye on / off
${P}setgoodbye set <message>
${P}setgoodbye reset
${P}setgoodbye view

*Variables:*
\`@user\` — mentions the leaving member
\`{group}\` — group name
\`{count}\` — remaining members

✐ Usage: _${P}setgoodbye set Your goodbye text here_
_Use @user for member name_`
            );
        }

        if (a0 === 'on')  { save({ goodbyeEnabled: true  }); return m.reply('✅ Goodbye message *ENABLED* for this group.'); }
        if (a0 === 'off') { save({ goodbyeEnabled: false }); return m.reply('❌ Goodbye message *DISABLED* for this group.'); }

        if (a0 === 'set') {
            const text = args.slice(1).join(' ').trim();
            if (!text) return m.reply(`Usage: ${P}setgoodbye set <your message>\n\nVariables: @user {group} {count}`);
            save({ goodbye: text, goodbyeEnabled: true });
            return m.reply(`✅ *Goodbye message updated and enabled!*`);
        }

        if (a0 === 'reset') {
            save({ goodbye: null });
            return m.reply('🔄 Goodbye message reset to default ASTRALENA design.');
        }

        if (a0 === 'view') {
            if (!cfg.goodbye) return m.reply('No custom goodbye set — using default ASTRALENA design.');
            return m.reply(`*Current goodbye message:*\n\n${cfg.goodbye}`);
        }

        return m.reply(`Unknown option. Try ${P}setgoodbye status`);
    }
};
              

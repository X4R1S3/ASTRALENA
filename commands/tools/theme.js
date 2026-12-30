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

'use strict';
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'theme',
    aliases: [],
    category: 'tools',
    description: 'Change the chat colour theme in a DM or group',
    usage: '.theme [jid/lid/group-link] <theme|number|clear|list>',
    reactions: { start: '🎨' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            const clean = r.args.filter(a => !/^--(?:dark|light)$/i.test(String(a)));
            if (clean.length === 1 && /^list$/i.test(clean[0])) {
                return reply(`Available colour-scheme themes:\n${ct.CHAT_THEMES.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nShort names: emerald, pink, red, purple, green, whatsapp, royal-blue, blue.`);
            }
            if (!clean.length) {
                return reply(`Available themes:\n${ct.CHAT_THEMES.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nExample: ${prefix}theme emerald  (or ${prefix}theme 3, ${prefix}theme clear)`);
            }
            if (await ct.groupEditBlocked(bot.sock, r.target)) return reply(ct.GROUP_BLOCK_MESSAGE);
            if (/^(clear|reset)$/i.test(clean[0])) {
                await ct.clearChatTheme(bot.sock, r.target);
                return reply(`Chat theme cleared${r.remote ? ` for ${r.target}` : ''}.`);
            }
            const joined = clean.join(' ');
            const id = ct.resolveTheme(joined)
                || (/^\d+$/.test(clean[0]) ? ct.CHAT_THEMES[Number(clean[0]) - 1] : null)
                || ct.matchName(ct.CHAT_THEMES, joined);
            if (!id) return reply(`Unknown theme. Try a name, a number, a full colour-scheme ID, or ${prefix}theme list.`);
            await ct.sendChatTheme(bot.sock, r.target, ct.themePayload(id).chatTheme);
            return reply(`Chat theme changed to ${id}${r.remote ? ` for ${r.target}` : ''}.`);
        } catch (e) {
            console.error('[theme]', e);
            return reply(`✘ Chat theme failed: ${e.message}`);
        }
    },
};

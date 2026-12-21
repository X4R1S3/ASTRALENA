'use strict';
const ct = require('../../lib/chatTheme');

module.exports = {
    name: 'theme',
    aliases: [],
    category: 'tools',
    description: 'Change the chat colour theme in a DM or group',
    usage: '.theme [jid/lid/group-link] <theme|list>',
    reactions: { start: '🎨' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            const clean = r.args.filter(a => !/^--(?:dark|light)$/i.test(String(a)));
            if (clean.length === 1 && /^list$/i.test(clean[0])) {
                return reply(`Available colour-scheme themes:\n${ct.listThemes().join('\n')}`);
            }
            if (!clean.length) {
                return reply(`Available themes:\n${ct.listThemes().join('\n')}\n\nExample: ${prefix}theme emerald`);
            }
            const id = ct.resolveTheme(clean.join(' '));
            if (!id) return reply(`Unknown theme. Try a name, a full colour-scheme ID, or ${prefix}theme list.`);
            await ct.sendChatTheme(bot.sock, r.target, ct.themePayload(id).chatTheme);
            return reply(`Chat theme changed to ${id}${r.remote ? ` for ${r.target}` : ''}.` + await ct.adminNote(bot.sock, r.target));
        } catch (e) {
            console.error('[theme]', e);
            return reply(`✘ Chat theme failed: ${e.message}`);
        }
    },
};

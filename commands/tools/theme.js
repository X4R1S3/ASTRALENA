'use strict';
const ct = require('../../lib/chatTheme');
const { box } = require('../../lib/viewOnce');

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
            if (!clean.length || (clean.length === 1 && /^list$/i.test(clean[0]))) {
                return reply(box('CHAT THEMES 🎨', ...ct.listThemes(), '', `Example: ${prefix}theme emerald`));
            }
            const id = ct.resolveTheme(clean.join(' '));
            if (!id) return reply(box('THEME', '✘ Unknown theme.', `Try a name, a full colour-scheme ID, or ${prefix}theme list.`));
            await ct.sendChatTheme(bot.sock, r.target, ct.themePayload(id).chatTheme);
            return reply(box('THEME 🎨', `✓ Chat theme changed to ${id}`, ...(r.remote ? [`Chat: ${r.target}`] : [])));
        } catch (e) {
            return reply(box('THEME', `✘ Chat theme failed: ${e.message}`));
        }
    },
};

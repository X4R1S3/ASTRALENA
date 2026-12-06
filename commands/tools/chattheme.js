'use strict';
const ct = require('../../lib/chatTheme');
const { box } = require('../../lib/viewOnce');

module.exports = {
    name: 'chattheme',
    aliases: ['solidtheme', 'doodletheme'],
    category: 'tools',
    description: 'Apply a solid-colour chat theme with doodles enabled',
    usage: '.chattheme [jid/lid/group-link] <preset|list> [--dark|--light] [light=#... dark=#...]',
    reactions: { start: '🎨' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            if (r.args.length === 1 && /^list$/i.test(r.args[0])) {
                return reply(box('SOLID THEMES 🎨', ct.listBubblePresets().join(', '), '', 'Doodles are always enabled by chattheme.'));
            }
            const requested = r.args.join(' ').trim() || 'default';
            const solidColor = ct.parseBubbleCustomization(r.args);
            if (!solidColor) return reply(box('CHATTHEME', '✘ Unknown solid-colour theme.', `Choose: ${ct.listBubblePresets().join(', ')}`, `or use ${prefix}chattheme list.`));
            solidColor.isDoodleEnabled = true;
            await ct.sendChatTheme(bot.sock, r.target, ct.bubblePayload(solidColor).chatTheme);
            return reply(box('CHATTHEME 🎨', `✓ Solid theme applied: ${requested.toLowerCase()}`, 'Doodles enabled', ...(r.remote ? [`Chat: ${r.target}`] : [])));
        } catch (e) {
            return reply(box('CHATTHEME', `✘ Solid chat theme update failed: ${e.message}`));
        }
    },
};

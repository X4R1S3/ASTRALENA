'use strict';
const ct = require('../../lib/chatTheme');

module.exports = {
    name: 'chatbubble',
    aliases: ['bubble', 'bubbles'],
    category: 'tools',
    description: 'Change chat bubble colours in a DM or group',
    usage: '.chatbubble [jid/lid/group-link] <preset|list> [--dark|--light] [light=#... dark=#... doodle=off]',
    reactions: { start: '🫧' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            if (r.args.length === 1 && /^list$/i.test(r.args[0])) {
                return reply(`Available bubble presets:\n${ct.listBubblePresets().join(', ')}`);
            }
            const requested = r.args.join(' ').trim() || 'default';
            const solidColor = ct.parseBubbleCustomization(r.args);
            if (!solidColor) return reply(`Unknown bubble preset. Choose: ${ct.listBubblePresets().join(', ')} or use ${prefix}chatbubble list.`);
            await ct.sendChatTheme(bot.sock, r.target, ct.bubblePayload(solidColor).chatTheme);
            return reply(`Chat bubbles changed to ${requested.toLowerCase()}${r.remote ? ` for ${r.target}` : ''}.` + await ct.adminNote(bot.sock, r.target));
        } catch (e) {
            console.error('[chatbubble]', e);
            return reply(`✘ Chat bubble update failed: ${e.message}`);
        }
    },
};

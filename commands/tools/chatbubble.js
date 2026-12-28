'use strict';
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'chatbubble',
    aliases: ['bubble', 'bubbles'],
    category: 'tools',
    description: 'Change chat bubble colours in a DM or group',
    usage: '.chatbubble [jid/lid/group-link] <preset|colour|#hex|list> [dark-colour] [--dark|--light] [light=#... dark=#... doodle=off]',
    reactions: { start: '🫧' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            if (r.args.length === 1 && /^list$/i.test(r.args[0])) {
                return reply(`Available bubble presets:\n${ct.listBubblePresets().join(', ')}\n\nMore colours: ${Object.keys(ct.VORTEX_COLORS).filter(c => c !== 'gray').join(', ')} or any #hex`);
            }
            const requested = r.args.join(' ').trim() || 'default';
            const spec = ct.parseSolidSpec(r.args.length ? r.args : ['default'], { vortexFirst: false });
            if (spec?.error) return reply(`That dark colour is not valid. Use a colour name or hex, like ${prefix}chatbubble blue navy`);
            if (!spec) return reply(`Unknown bubble preset. Choose: ${ct.listBubblePresets().join(', ')}, a colour name, or a #hex, or use ${prefix}chatbubble list.`);
            if (await ct.groupEditBlocked(bot.sock, r.target)) return reply(ct.GROUP_BLOCK_MESSAGE);
            await ct.sendChatTheme(bot.sock, r.target, ct.bubblePayload(spec.solidColor).chatTheme);
            return reply(`Chat bubbles changed to ${requested.toLowerCase()}${r.remote ? ` for ${r.target}` : ''}.`);
        } catch (e) {
            console.error('[chatbubble]', e);
            return reply(`✘ Chat bubble update failed: ${e.message}`);
        }
    },
};

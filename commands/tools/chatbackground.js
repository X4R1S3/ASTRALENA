'use strict';
const ct = require('../../lib/chatTheme');
const { box } = require('../../lib/viewOnce');

// Named chatbackground (not "background") to avoid clashing with other commands.
module.exports = {
    name: 'chatbackground',
    aliases: ['chatwallpaper', 'wallpaperchat'],
    category: 'tools',
    description: 'Change the chat wallpaper in a DM or group',
    usage: '.chatbackground [jid/lid/group-link] <image-url|list> [dim=0] or reply to an image',
    reactions: { start: '🖼️' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            if (r.args.length === 1 && /^list$/i.test(r.args[0])) {
                return reply(box('CHAT BACKGROUND 🖼️', 'Direct http(s) image URLs, replied images,', 'and dim=0 through dim=1.'));
            }
            const source = await ct.getWallpaperSource(m, r.args);
            if (!source) return reply(box('CHATBACKGROUND', `Send an image URL or reply to an image with ${prefix}chatbackground.`, 'Optional: dim=0.3 to dim the wallpaper.'));
            await ct.setChatWallpaper(bot.sock, r.target, source, { dimLevel: ct.parseDimLevel(r.args) });
            return reply(box('CHATBACKGROUND 🖼️', '✓ Chat wallpaper updated', ...(r.remote ? [`Chat: ${r.target}`] : [])));
        } catch (e) {
            return reply(box('CHATBACKGROUND', `✘ Chat wallpaper failed: ${e.message}`));
        }
    },
};

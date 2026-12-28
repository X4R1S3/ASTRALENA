'use strict';
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

// Vortex's .getwallpaper: send back the wallpaper last set here with .setwallpaper.
module.exports = {
    name: 'getwallpaper',
    aliases: ['getchatwallpaper', 'wallpaperget'],
    category: 'tools',
    description: 'Get the wallpaper last set for this chat with .setwallpaper',
    usage: '.getwallpaper [jid/group-link]',
    ownerOnly: true,
    reactions: { start: '🖼️' },

    async execute(bot, m, args) {
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveChatTarget(bot.sock, m, [...args]);
            const image = ct.readWallpaper(r.target);
            if (!image) return reply('No wallpaper has been set for this chat with .setwallpaper yet.');
            let name = null;
            if (r.target.endsWith('@g.us')) { try { name = (await bot.sock.groupMetadata(r.target))?.subject || null; } catch {} }
            return bot.sock.sendMessage(m.chat, { image, caption: name ? `Wallpaper set for ${name}` : 'Wallpaper set for this chat' }, { quoted: m._raw || m });
        } catch (e) {
            return reply(e?.message || 'Could not read the wallpaper.');
        }
    },
};

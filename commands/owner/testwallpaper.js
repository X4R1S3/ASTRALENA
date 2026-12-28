'use strict';
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'testwallpaper',
    aliases: ['testtheme'],
    category: 'owner',
    description: 'Send a WhatsApp chat theme or animated-wallpaper payload',
    usage: '.testwallpaper <theme-id> | .testwallpaper animated <id>',
    ownerOnly: true,

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        const action = String(args[0] || '').toLowerCase();

        if (action === 'animated') {
            const id = args[1];
            if (!id) return reply(`Usage: ${prefix}testwallpaper animated <real animated wallpaper ID>`);
            try {
                await ct.sendChatTheme(bot.sock, m.chat, { animatedWallpaper: { id, dimLevel: 0.25 } });
                return reply(`Animated wallpaper payload sent for ID: ${id}`);
            } catch (e) { return reply(`✘ Animated wallpaper failed: ${e.message}`); }
        }

        const selected = ct.findFamily(action);
        if (!selected) return reply(`Unknown theme ID. Use ${prefix}wallpaperids first.`);
        try {
            await ct.sendChatTheme(bot.sock, m.chat, { chatThemeId: selected });
            return reply(`Chat theme payload sent: ${selected} (${ct.familyWireId(selected)})`);
        } catch (e) { return reply(`✘ Chat theme failed: ${e.message}`); }
    },
};

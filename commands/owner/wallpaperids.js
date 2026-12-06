'use strict';
const ct = require('../../lib/chatTheme');

module.exports = {
    name: 'wallpaperids',
    aliases: ['themeids'],
    category: 'owner',
    description: 'List WhatsApp chat colour-scheme IDs',
    ownerOnly: true,

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const lines = ct.FAMILY_IDS.map((id, i) => `│ ${i + 1}. ${id} → ${ct.familyWireId(id)}`).join('\n');
        return (args.reply || (t => m.reply(t)))(
            '╭─❍ *WHATSAPP CHAT COLOR SCHEMES*\n│\n' + lines +
            `\n│\n│ Test one with:\n│ *${prefix}testwallpaper WhatsApp-Green*\n│\n` +
            '│ These are static colour-scheme IDs, not animated wallpaper IDs.\n│ Animated wallpapers need a separate real asset ID.\n╰────────────────');
    },
};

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

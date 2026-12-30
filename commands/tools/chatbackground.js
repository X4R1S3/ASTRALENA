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
                return reply('Chat background supports direct http(s) image URLs, replied images, and dim=0 through dim=1.');
            }
            let source = null;
            const img = await ct.downloadCommandImage(m);
            if (img.present) {
                if (!img.buffer) return reply('Could not download that image. Try again with a fresh copy.');
                source = img.buffer;
            } else {
                source = await ct.getWallpaperSource(m, r.args);
            }
            if (!source) return reply(`Send an image URL or reply to an image with ${prefix}chatbackground. Optional: dim=0.3 to dim the wallpaper.`);
            if (await ct.groupEditBlocked(bot.sock, r.target)) return reply(ct.GROUP_BLOCK_MESSAGE);
            const prepared = await ct.setChatWallpaper(bot.sock, r.target, source, r.args.some(w => /^dim(level)?=/i.test(w)) ? { dimLevel: ct.parseDimLevel(r.args) } : {});
            const saved = ct.recordWallpaper(r.target, prepared);
            return reply(`Chat wallpaper updated${r.remote ? ` for ${r.target}` : ''}.${saved ? '' : ' (Note: could not save local copy for .getwallpaper.)'}`);
        } catch (e) {
            console.error('[chatbackground]', e);
            return reply(`✘ Chat wallpaper failed: ${e.message}`);
        }
    },
};

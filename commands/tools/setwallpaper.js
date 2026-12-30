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
    name: 'setwallpaper',
    aliases: ['setchatwallpaper', 'wallpaperset'],
    category: 'tools',
    description: 'Set the chat wallpaper from an image, a link or a user\'s profile picture',
    usage: '.setwallpaper (image caption | reply to image | <image link> | @user) [dim=0.2]',
    ownerOnly: true,
    reactions: { start: '🖼️' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        const usage = `Use: ${prefix}setwallpaper with an image caption, reply to an image, ${prefix}setwallpaper @user for their profile picture, or ${prefix}setwallpaper <image link>`;
        try {
            const r = await ct.resolveChatTarget(bot.sock, m, [...args]);
            const words = r.args;
            const target = r.target;

            let buffer = null;
            const img = await ct.downloadCommandImage(m);
            if (img.present) {
                if (!img.buffer) return reply('Could not download that image. Try again with a fresh copy.');
                buffer = img.buffer;
            } else {
                const link = words.find(w => /^https?:\/\//i.test(String(w)));
                if (link) {
                    try { buffer = await ct.fetchImageLink(link); } catch (e) { return reply(`Could not fetch an image from that link. ${e.message}`); }
                    if (!buffer) return reply('Could not fetch an image from that link.');
                } else {
                    const user = ct.pointedUser(m, [bot.sock?.user?.id, bot.sock?.user?.lid])
                        || words.find(w => /@(s\.whatsapp\.net|lid)$/.test(String(w)));
                    if (user) {
                        const pic = await ct.profilePictureBuffer(bot.sock, user);
                        if (pic === 'none') return reply('That user has no profile picture.');
                        if (!pic) return reply("Could not fetch that user's profile picture. Try again.");
                        buffer = pic;
                    }
                }
            }
            if (!buffer) return reply(usage);

            let groupName = null;
            if (target.endsWith('@g.us')) {
                let meta = null;
                try { meta = await bot.sock.groupMetadata(target); } catch {}
                if (!meta) return reply("I'm not in that group, so I can't set its wallpaper. Add me first.");
                groupName = meta.subject;
                if (await ct.groupEditBlocked(bot.sock, target)) return reply(ct.GROUP_BLOCK_MESSAGE);
            }

            let prepared, saved = false;
            try {
                prepared = await ct.setChatWallpaper(bot.sock, target, buffer, words.some(w => /^dim(level)?=/i.test(w)) ? { dimLevel: ct.parseDimLevel(words) } : {});
                saved = ct.recordWallpaper(target, prepared);
            } catch (e) {
                console.error('[SetWallpaper] failed:', e?.stack || e?.message || e);
                return reply(`Failed to set the wallpaper: ${String(e?.message || e).slice(0, 120)}`);
            }
            return reply(`✓ Wallpaper updated${groupName ? ` for ${groupName}` : ' for this chat'}. You can replace it any time.${saved ? ' A local copy is available with .getwallpaper.' : ' WhatsApp was updated, but the local copy could not be saved for .getwallpaper.'}`
                + (d => d ? `\n\nuploadMediaType: ${d.uploadMediaType}\nuploadPath: ${d.uploadPath}\nhkdfContext: ${d.hkdfContext}\nfallback: ${d.fallback}` : '')(ct.getWallpaperDiag?.()));
        } catch (e) {
            console.error('[SetWallpaper]', e);
            return reply(e?.message?.startsWith('Only the owner') ? e.message : 'Failed to set the wallpaper. Try again.');
        }
    },
};

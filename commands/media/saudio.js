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
const sa = require('../../lib/stickerAudio');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'saudio',
    aliases: ['sa', 'stickeraudio'],
    category: 'media',
    description: 'Create sticker audio directly or build one with add and push',
    usage: '.saudio | .saudio add | .saudio push | .saudio <audio url>',
    reactions: { start: '🔊' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        const sock = bot.sock;
        const action = String(args[0] || '').toLowerCase();
        const quoted = { quoted: m._raw || m };

        try {
            if (!args.length) {
                if (!m.quoted || !sa.mediaKind(m.quoted).video) return reply(sa.saudioHelp(prefix));
            }

            if (action === 'add') {
                const draft = await sa.addDraftMedia(m, m.quoted);
                const both = draft.stickerBuffer && draft.stickerAudio;
                const added = both ? 'sticker and audio' : draft.stickerBuffer ? 'sticker' : 'audio';
                return reply(`✓ Saved ${added}. ${both ? `Use ${prefix}saudio push.` : 'Add the other media, then use ' + prefix + 'saudio push.'}`);
            }

            if (action === 'push') {
                const draft = sa.drafts.get(sa.draftKey(m));
                if (!draft?.stickerBuffer || !draft?.stickerAudio) {
                    return reply(`Add both a sticker and audio first: reply to each with \`${prefix}saudio add\`, then use \`${prefix}saudio push\`.`);
                }
                await sa.sendStickerAudio(sock, m.chat, { sticker: draft.stickerBuffer, stickerAudio: draft.stickerAudio }, quoted);
                sa.drafts.delete(sa.draftKey(m));
                return;
            }

            const audioUrl = (args[0] || '').trim();
            const payload = await sa.createStickerAudioPayload(m.quoted, audioUrl);
            await sa.sendStickerAudio(sock, m.chat, { sticker: payload.stickerBuffer, stickerAudio: payload.stickerAudio }, quoted);
        } catch (err) {
            console.error('[SAUDIO]', err);
            reply(`\`✘ ${err.message}\``);
        }
    },
};

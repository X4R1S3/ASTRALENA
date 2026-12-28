'use strict';
const sa = require('../../lib/stickerAudio');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

// Sticker that plays a sound. The heavy lifting lives in lib/stickerAudio.js
// so `.mention saudio` can reuse it.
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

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

const { CAPTION } = require('../../lib/captionEngine');

const {
    getQuoted,
    downloadMedia,
    encodeOpus,
    fetchLinkPreview,
    deleteTrackedStatuses,
    parsePipeArgs,
    deliver,
    TEXT_BG_COLOR,
} = require('../../lib/gcstatsus-core');

async function resolveTarget(bot, m, { rawText, target }) {
    const sock = bot.sock;

    if (target === 'all') return { mode: 'broadcast', strippedRaw: rawText };
    if (target) {
        try { await sock.groupMetadata(target); }
        catch { return { mode: 'error', message: "❌ I'm not in that group (or the JID is wrong)." }; }
        return { mode: 'single', jid: target, strippedRaw: rawText };
    }
    if (m.isGroup) return { mode: 'single', jid: m.chat, strippedRaw: rawText };

    return {
        mode: 'error',
        message:
`This isn't a group, so I need to know which group to post to.

Add the target after a "|":
${bot.prefix}gcstatus Hello world!|all
${bot.prefix}gcstatus Hello world!|12036xxxxxxxxxx@g.us

Only have an invite link, not the JID? Use ${bot.prefix}gclinkstatus instead.`,
    };
}

module.exports = {
    name: 'gcstatus',
    aliases: ['groupstatus', 'gstatus', 'poststatus'],
    category: 'general',
    reactions: { start: '🌹' },
    description: "Post text, link, image, video, audio or document to a group's status feed. Target the current group, \"all\", or a specific group JID. Supports colors and clearing tracked statuses. For invite-link targeting, use .gclinkstatus instead.",
    groupOnly: false,

    async execute(bot, m, args) {
        const sock   = bot.sock;
        const quoted = getQuoted(m);
        const rawFull = args.join(' ').trim();

        const quotedText    = quoted?.conversation || quoted?.extendedTextMessage?.text || '';
        const quotedCaption = quoted?.imageMessage?.caption || quoted?.videoMessage?.caption
                            || quoted?.documentMessage?.caption || '';
        void quotedCaption;

        const { text: parsedText, backgroundColor, target } = parsePipeArgs(rawFull);

        const imgMsg   = quoted?.imageMessage || quoted?.stickerMessage;
        const hasMedia = !!(imgMsg || quoted?.videoMessage || quoted?.audioMessage || quoted?.documentMessage);
        const isClear  = parsedText.toLowerCase() === 'clear';

        if (!isClear && !hasMedia && !quotedText && !parsedText) {
            return m.reply(
`📊 GCStatus — Post to Group Status

Usage:
${bot.prefix}gcstatus Hello world!               — text status
${bot.prefix}gcstatus Hello world!|bg:blue — colored background status
${bot.prefix}gcstatus https://link.com            — link/preview status
${bot.prefix}gcstatus Hello world!|all            — broadcast to every group
${bot.prefix}gcstatus Hello world!|12036...@g.us  — post to one specific group
${bot.prefix}gcstatus clear                       — delete every status posted here
${bot.prefix}gcstatus clear|12036...@g.us         — ...for a specific group (works from DM)
Reply to 📷 photo    + ${bot.prefix}gcstatus [caption]
Reply to 🎥 video    + ${bot.prefix}gcstatus [caption]
Reply to 🎵 audio    + ${bot.prefix}gcstatus
Reply to 📄 document + ${bot.prefix}gcstatus [caption]
Reply to 💬 any message + ${bot.prefix}gcstatus

Only have an invite link, not the JID? Use ${bot.prefix}gclinkstatus instead.

Colors: use bg: with named colors or raw hex codes, e.g. bg:blue
Color and target can be combined, in either order: "Hello|blue|all".

No admin role needed.`
            );
        }

        const targetInfo = await resolveTarget(bot, m, { rawText: rawFull, target });
        if (targetInfo.mode === 'error') return m.reply(targetInfo.message);

        const bgColor = backgroundColor || TEXT_BG_COLOR;

        if (isClear) {
            if (targetInfo.mode === 'broadcast') {
                return m.reply(`"clear" can't be broadcast — name one group, e.g. ${bot.prefix}gcstatus clear|12036...@g.us`);
            }
            const { deleted, failed, hadAny } = await deleteTrackedStatuses(sock, targetInfo.jid);
            if (!hadAny) return m.reply('No tracked statuses to delete for that group.');
            return m.reply(`🧹 Cleared ${deleted} status(es)` + (failed ? `, ${failed} failed` : '') + '.');
        }

        if (imgMsg) {
            await m.reply(targetInfo.mode === 'broadcast' ? '⏳ Broadcasting image to all your groups…' : '⏳ Posting image to group status…');
            try {
                const type = quoted.imageMessage ? 'image' : 'sticker';
                const buf  = await downloadMedia(imgMsg, type);
                const result = await deliver(sock, targetInfo, async () => ({ image: buf, caption: parsedText || '' }));
                return m.reply(result.broadcast
                    ? `✅ Broadcast done.\nSuccess: ${result.success}\nFailed: ${result.failed}`
                    : `✅ Posted to group status!\n📸 Type: Image` + (parsedText ? `\n💬 Caption: ${parsedText}` : ''));
            } catch (err) {
                return m.reply(`❌ Failed to post image: ${err.message}`);
            }
        }

        if (quoted?.videoMessage) {
            await m.reply(targetInfo.mode === 'broadcast' ? '⏳ Broadcasting video to all your groups…' : '⏳ Posting video to group status…');
            try {
                const buf = await downloadMedia(quoted.videoMessage, 'video');
                const result = await deliver(sock, targetInfo, async () => ({ video: buf, caption: parsedText || '' }));
                return m.reply(result.broadcast
                    ? `✅ Broadcast done.\nSuccess: ${result.success}\nFailed: ${result.failed}`
                    : `✅ Posted to group status!\n🎥 Type: Video` + (parsedText ? `\n💬 Caption: ${parsedText}` : ''));
            } catch (err) {
                return m.reply(`❌ Failed to post video: ${err.message}`);
            }
        }

        if (quoted?.audioMessage) {
            await m.reply(targetInfo.mode === 'broadcast' ? '⏳ Broadcasting audio to all your groups…' : '⏳ Posting audio to group status…');
            try {
                const rawAudio = await downloadMedia(quoted.audioMessage, 'audio');
                const buf = await encodeOpus(rawAudio);
                const result = await deliver(sock, targetInfo, async () => ({ audio: buf, mimetype: 'audio/ogg; codecs=opus', ptt: true }));
                return m.reply(result.broadcast
                    ? `✅ Broadcast done.\nSuccess: ${result.success}\nFailed: ${result.failed}`
                    : '✅ Posted to group status!\n🎵 Type: Audio');
            } catch (err) {
                return m.reply(`❌ Failed to post audio: ${err.message}`);
            }
        }

        if (quoted?.documentMessage) {
            await m.reply(targetInfo.mode === 'broadcast' ? '⏳ Broadcasting document to all your groups…' : '⏳ Posting document to group status…');
            try {
                const doc = quoted.documentMessage;
                const buf = await downloadMedia(doc, 'document');
                const result = await deliver(sock, targetInfo, async () => ({
                    document: buf,
                    mimetype: doc.mimetype || 'application/octet-stream',
                    fileName: doc.fileName || 'document',
                    caption: parsedText || '',
                }));
                return m.reply(result.broadcast
                    ? `✅ Broadcast done.\nSuccess: ${result.success}\nFailed: ${result.failed}`
                    : `✅ Posted to group status!\n📄 Type: Document` + (parsedText ? `\n💬 Caption: ${parsedText}` : ''));
            } catch (err) {
                return m.reply(`❌ Failed to post document: ${err.message}`);
            }
        }

        const messageText = parsedText || quotedText;
        if (!messageText) {
            return m.reply('❌ Please provide a message to post (or reply to something).');
        }

        const isUrl = /https?:\/\//i.test(messageText);
        await m.reply(targetInfo.mode === 'broadcast' ? '⏳ Broadcasting to your groups…' : '⏳ Posting to group status…');
        try {
            const result = await deliver(sock, targetInfo, async () => {
                if (isUrl) {
                    const preview = await fetchLinkPreview(messageText);
                    return {
                        text: messageText,
                        richPreview: true,
                        ...(preview.title       ? { previewTitle: preview.title }             : {}),
                        ...(preview.description ? { previewDescription: preview.description } : {}),
                        ...(preview.imageBuffer ? { previewImage: preview.imageBuffer }        : {}),
                    };
                }
                return { text: messageText, backgroundColor: bgColor };
            });
            return m.reply(result.broadcast
                ? `✅ Broadcast done.\nSuccess: ${result.success}\nFailed: ${result.failed}`
                : `✅ Posted to group status!\n${isUrl ? '🔗 Type: Link' : '💬 Type: Text'}\n📝 "${messageText.slice(0, 60)}${messageText.length > 60 ? '…' : ''}"`);
        } catch (err) {
            return m.reply(`❌ Failed to post: ${err.message}`);
        }
    },
};
                        

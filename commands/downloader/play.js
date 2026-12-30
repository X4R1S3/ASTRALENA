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

const yts = require('yt-search');
const { fetchMedia, sendMedia, friendlyError, safeName } = require('../../lib/socialdl');
const { getYouTubeAudio, extractYouTubeId } = require('../../lib/ytaudio');
const { CAPTION } = require('../../lib/captionEngine');

const MAX_SONG_SECONDS = 30 * 60;

function videoIdOf(text) {
    return text.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i)?.[1] || null;
}

module.exports = {
    name: 'play',
    alias: ['song', 'music'],
    desc: 'Download and send YouTube music',
    category: 'downloader',
    reactions: { start: '🦋' },

    execute: async (sock, m, { reply, args, prefix }) => {
        const query = args.join(' ').trim();
        if (!query) {
            return await reply(`_*provide a query*_\n_❡ example: ${prefix}play unstoppable_`);
        }

        let media;
        try {
            const id = videoIdOf(query);
            const ytsa = id ? await yts({ videoId: id }) : (await yts(query)).videos[0];

            if (!ytsa) {
                return await reply('❌ No results found for: ' + query);
            }

            const seconds = Number(ytsa.seconds) || Number(ytsa.duration?.seconds) || 0;
            if (seconds > MAX_SONG_SECONDS) {
                return await reply(`❌ That track is too long (max ${MAX_SONG_SECONDS / 60} minutes).\n*${ytsa.title}*`);
            }

            const videoId = id || ytsa.videoId || extractYouTubeId(ytsa.url);
            const url = ytsa.url || `https://www.youtube.com/watch?v=${videoId}`;

            let audio = null;
            try {
                media = await fetchMedia(url, { platform: 'youtube', audioOnly: true });
            } catch (err) {
                console.warn('[play] shared downloader failed, trying converters:', err.message);
                audio = await getYouTubeAudio(videoId);
            }

            const stamp = ytsa.duration?.timestamp || ytsa.timestamp || '?';
            const cap = `*${ytsa.title}*\n\n00:00 ───◁ㅤ ❚❚ ㅤ▷─── ${stamp} ♡`;
            const thumb = ytsa.thumbnail || ytsa.image;
            const preview = thumb ? {
                externalAdReply: {
                    title: ytsa.title,
                    body: cap,
                    mediaType: 1,
                    thumbnailUrl: thumb,
                    sourceUrl: url,
                    renderLargerThumbnail: true,
                    showAdAttribution: false,
                },
            } : undefined;

            if (thumb) {
                await (sock.sock || sock).sendMessage(m.chat, {
                    image: { url: thumb },
                    caption: cap
                }, { quoted: m }).catch(() => reply(cap));
            } else {
                await reply(cap);
            }

            if (audio) {
                await (sock.sock || sock).sendMessage(m.chat, {
                    audio: audio.buffer,
                    mimetype: 'audio/mpeg',
                    ptt: false,
                    fileName: `${safeName(ytsa.title, 'song')}.mp3`,
                    ...(preview ? { contextInfo: preview } : {}),
                }, { quoted: m });
            } else {
                await sendMedia(sock, m, media, {
                    name: safeName(ytsa.title, 'song'),
                    contextInfo: preview,
                });
            }

        } catch (err) {
            console.error('[play]', err?.message || err);
            return await reply(friendlyError(err));
        } finally {
            media?.cleanup();
        }
    }
};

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
const axios = require('axios');
const { quotedUrl } = require('../../lib/quotedUrl');
const { CAPTION } = require('../../lib/captionEngine');
 
 
module.exports = {
    commands:    ['soundcloud', 'scdl', 'sc'],
    category: 'downloader',
    reactions: { start: '🐙' },
    description: 'Download SoundCloud audio',
    permission:  'public',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, { sender, contextInfo }) => {
        const url = args[0] || quotedUrl(message);
        if (!url || !url.includes('soundcloud.com')) {
            return sock.sendMessage(message.chat, {
                text: 'Please provide a valid SoundCloud URL.\nExample: `.sc https://soundcloud.com/artist/track`',
                contextInfo
            }, { quoted: message });
        }
        await sock.sendMessage(message.chat, { text: 'Downloading SoundCloud audio...', contextInfo }, { quoted: message });
 
        const strategies = [
            async () => {
                const res = await axios.get(
                    `https://soundcloudmp3.io/api/soundcloud?url=${encodeURIComponent(url)}`,
                    { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 20000 }
                );
                const d = res.data;
                const audioUrl = d?.url || d?.download_url || d?.audio;
                if (!audioUrl) throw new Error('no url');
                return { audioUrl, title: d?.title || 'SoundCloud Track', author: d?.artist || 'Unknown' };
            },
            async () => {
                const res = await axios.get(
                    `https://api.fabdl.com/soundcloud/get?url=${encodeURIComponent(url)}`,
                    { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 20000 }
                );
                const d = res.data?.result;
                const audioUrl = d?.download_url || d?.url;
                if (!audioUrl) throw new Error('no url');
                return { audioUrl, title: d?.title || 'SoundCloud Track', author: d?.artist || 'Unknown' };
            },
        ];
 
        for (const strat of strategies) {
            try {
                const { audioUrl, title, author } = await strat();
                await sock.sendMessage(message.chat, {
                    audio: { url: audioUrl }, mimetype: 'audio/mpeg', ptt: false, contextInfo
                }, { quoted: message });
                await sock.sendMessage(message.chat, {
                    text: `*${title}*\nArtist: ${author}`, contextInfo
                }, { quoted: message });
                return;
            } catch {}
        }
 
        await sock.sendMessage(message.chat, {
            text:
                `*SoundCloud Download Failed*\n\n` +
                `Use one of these free tools instead:\n\n` +
                `https://soundcloudmp3.io\n` +
                `https://www.klickaud.co\n\n` +
                `_Paste your SoundCloud link there_`,
            contextInfo
        }, { quoted: message });
    }
};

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
    commands:    ['reddit', 'rdl'],
    category: 'downloader',
    reactions: { start: '🐝' },
    description: 'Download Reddit images and videos',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { contextInfo }) => {
        const destination = message.chat;
        const url = args[0] || quotedUrl(message);
        if (!url || !url.includes('reddit.com')) {
            return sock.sendMessage(destination, {
                text: 'Please provide a valid Reddit URL.\nExample: .reddit https://reddit.com/r/sub/comments/abc/title/',
                contextInfo
            }, { quoted: message });
        }
        await sock.sendMessage(destination, { text: 'Fetching Reddit media...', contextInfo }, { quoted: message });
        try {
            const jsonUrl = url.replace(/\/?$/, '') + '.json';
            const { data } = await axios.get(jsonUrl, {
                timeout: 20000,
                headers: { 'User-Agent': 'AstralenaAI/1.0' }
            });
            const post = data?.[0]?.data?.children?.[0]?.data;
            if (!post) throw new Error('Could not fetch post data.');
            const title = post.title || 'Reddit Post';
            if (post.is_video && post.media?.reddit_video?.fallback_url) {
                const videoUrl = post.media.reddit_video.fallback_url.split('?')[0];
                await sock.sendMessage(destination, {
                    video: { url: videoUrl },
                    caption: `*${title}*\n${post.ups} upvotes`,
                    contextInfo
                }, { quoted: message });
            } else if (post.url && /\.(jpg|jpeg|png|gif|webp)$/i.test(post.url)) {
                await sock.sendMessage(destination, {
                    image: { url: post.url },
                    caption: `*${title}*\n${post.ups} upvotes`,
                    contextInfo
                }, { quoted: message });
            } else {
                await sock.sendMessage(destination, {
                    text: `*${title}*\n\n${post.selftext ? post.selftext.slice(0, 500) : '(no text)'}\n\n${post.ups} upvotes`,
                    contextInfo
                }, { quoted: message });
            }
        } catch (e) {
            await sock.sendMessage(destination, { text: `Reddit fetch failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

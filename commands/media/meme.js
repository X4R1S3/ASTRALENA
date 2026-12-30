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
const { CAPTION } = require('../../lib/captionEngine');
 
 
async function getImgflipMeme() {
    const res = await axios.get('https://api.imgflip.com/get_memes', {
        headers: { 'User-Agent': 'ASTRALENA AI/2.0' },
        timeout: 8000
    });
    const memes = res.data?.data?.memes;
    if (!memes?.length) throw new Error('no memes');
    return memes[Math.floor(Math.random() * Math.min(memes.length, 50))];
}
 
async function getRedditMeme(sub) {
    const res = await axios.get(
        `https://www.reddit.com/r/${encodeURIComponent(sub)}/random/.json`,
        {
            headers: { 'User-Agent': 'ASTRALENA AI/2.0' },
            timeout: 10000
        }
    );
    const posts = res.data?.[0]?.data?.children || res.data?.data?.children;
    const post  = Array.isArray(posts) ? posts[0]?.data : null;
    if (!post?.url || !post.url.match(/\.(jpg|jpeg|png|gif|webp)$/i)) throw new Error('no image');
    return {
        url:       post.url,
        title:     post.title,
        author:    post.author,
        subreddit: post.subreddit,
        ups:       post.ups,
    };
}
 
module.exports = {
    commands:    ['meme', 'memes'],
    category: 'media',
    reactions: { start: '🥤' },
    description: 'Get a random meme image',
    usage:       '.meme [subreddit]',
    permission:  'public',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { contextInfo } = ctx;
        const jid = message.key.remoteJid;
        const sub = args[0] || 'memes';
 
        await sock.sendPresenceUpdate('composing', jid);
 
        try {
            const meme = await getRedditMeme(sub);
            await sock.sendMessage(jid, {
                image:   { url: meme.url },
                caption: `ðŸ˜‚ *${meme.title.slice(0, 150)}*\n\nðŸ‘¤ u/${meme.author}  â€¢  r/${meme.subreddit}  â€¢  ðŸ‘ ${(meme.ups || 0).toLocaleString()}`,
                contextInfo
            }, { quoted: message });
            return;
        } catch {}
 
        try {
            const meme = await getImgflipMeme();
            await sock.sendMessage(jid, {
                image:   { url: meme.url },
                caption: `ðŸ˜‚ *${meme.name}*\n\n_Template from Imgflip_`,
                contextInfo
            }, { quoted: message });
            return;
        } catch {}
 
        await sock.sendMessage(jid, {
            text: `ðŸ˜‚ Couldn't fetch a meme right now. Try again or check r/memes:\nhttps://www.reddit.com/r/memes`,
            contextInfo
        }, { quoted: message });
    }
};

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
 
const WAIFU_TAGS = {
    waifu:     'waifu',
    neko:      'maid',
    maid:      'maid',
    marin:     'uniform',
    uniform:   'uniform',
    selfies:   'selfies',
    raiden:    'raiden-shogun',
    oppai:     'oppai',
    rias:      'rias-gremory',
    kamisato:  'kamisato-ayaka',
    wink:      'wink',
    blush:     'blush',
    smile:     'smile',
    wave:      'wave',
    happy:     'happy',
    husbando:  'husbando',
    shinobu:   'shinobu',
    megumin:   'megumin',
    ero:       'ero',
};
 
const DESCRIPTIONS = {
    waifu:    'ðŸŒ¸ Waifu time!',
    neko:     'ðŸ± Neko!',
    maid:     'ðŸ§¹ Maid-sama!',
    uniform:  'ðŸŽ“ School uniform!',
    selfies:  'ðŸ“¸ Anime selfie!',
    raiden:   'âš¡ Raiden Shogun!',
    oppai:    'ðŸŒ¸ Oppai!',
    rias:     'ðŸ˜ˆ Rias Gremory!',
    kamisato: 'â„ï¸ Kamisato Ayaka!',
    wink:     'ðŸ˜‰ Wink~',
    blush:    'ðŸ˜³ Blushing~',
    smile:    'ðŸ˜Š Smiling~',
    wave:     'ðŸ‘‹ Waving~',
    happy:    'ðŸŽ‰ Happy~',
    husbando: 'ðŸ’ª Husbando!',
    shinobu:  'ðŸ¦‹ Shinobu!',
    megumin:  'ðŸ’¥ Megumin!',
    ero:      'ðŸ”ž Ero~',
};
 
async function fetchWaifuIm(tag) {
    const resp = await axios.get('https://api.waifu.im/search', {
        params: { included_tags: tag, is_nsfw: false },
        timeout: 12000
    });
    const images = resp.data?.images;
    if (!images?.length) throw new Error('No image returned');
    return images[Math.floor(Math.random() * images.length)];
}
 
async function fetchWaifuPics(type = 'waifu') {
    const resp = await axios.get(`https://api.waifu.pics/sfw/${type}`, { timeout: 10000 });
    return { url: resp.data?.url, source: null };
}
 
module.exports = {
    commands:   [...new Set(['waifu', 'neko', 'maid', 'husbando', 'shinobu', 'megumin',
                             'uniform', 'selfies', 'raiden', 'rias', 'kamisato',
                             'wink', 'blush', 'smile', 'wave', 'happy'])],
    description: 'Anime girl/guy images â€” waifu, neko, maid, husbando, shinobu, megumin, raiden, rias, and more',
    category:   'fun',
    reactions: { start: '⭐' },
    usage:      '.waifu | .neko | .maid | .husbando | .shinobu | .megumin',
    permission: 'public',
    group:      true,
    private:    true,
 
    run: async (sock, message, args, ctx) => {
        const { jid, contextInfo } = ctx;
 
        const rawCmd = (message.message?.extendedTextMessage?.text
            || message.message?.conversation || '').trim().split(/\s+/)[0].replace(/^\./, '').toLowerCase();
 
        const tag = WAIFU_TAGS[rawCmd] || 'waifu';
        const label = DESCRIPTIONS[rawCmd] || 'ðŸŒ¸ Waifu!';
 
        try {
            await sock.sendPresenceUpdate('composing', jid);
 
            let imageUrl, sourceUrl;
            try {
                const img = await fetchWaifuIm(tag);
                imageUrl  = img.url;
                sourceUrl = img.source || null;
            } catch {
                const wpType = ['waifu','neko','shinobu','megumin','blush','smile','wave','happy','wink'].includes(rawCmd)
                    ? rawCmd : 'waifu';
                const fb = await fetchWaifuPics(wpType);
                imageUrl  = fb.url;
                sourceUrl = null;
            }
 
            if (!imageUrl) throw new Error('No image URL');
 
            const imgResp = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 15000 });
 
            const caption = sourceUrl
                ? `${label}\n\nðŸ”— _Source: ${sourceUrl}_`
                : label;
 
            await sock.sendMessage(jid, {
                image:   Buffer.from(imgResp.data),
                caption,
                contextInfo
            }, { quoted: message });
 
        } catch (e) {
            await sock.sendMessage(jid, {
                text: `âŒ Failed to fetch image: ${e.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};

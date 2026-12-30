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

const axios = require('axios');
const FormData = require('form-data');

const HOST = 'shazam-song-recognition-api.p.rapidapi.com';

function _headers(bot) {
    const key = bot?.config?.RAPIDAPI_KEY || process.env.RAPIDAPI_KEY;
    return key ? { 'x-rapidapi-key': key, 'x-rapidapi-host': HOST } : null;
}

function isConfigured(bot) {
    return !!(bot?.config?.RAPIDAPI_KEY || process.env.RAPIDAPI_KEY);
}

function _parseResult(data) {
    const track = data?.track || data?.result || data;
    if (!track || (!track.title && !track.subtitle)) return null;
    return {
        title:     track.title    || null,
        artist:    track.subtitle || track.artist || null,
        coverArt:  track.images?.coverart || track.images?.background || null,
        shazamUrl: track.url || null,
    };
}

async function identifySong(bot, audioBuffer) {
    if (!audioBuffer || !audioBuffer.length) return null;
    const headers = _headers(bot);
    if (!headers) return null;

    try {
        const form = new FormData();
        form.append('file', audioBuffer, { filename: 'audio.mp3', contentType: 'audio/mpeg' });
        const { data } = await axios.post(`https://${HOST}/recognize/file`, form, {
            headers: { ...headers, ...form.getHeaders() },
            timeout: 30000,
        });
        return _parseResult(data);
    } catch (e) {
        console.error('[musicId] file recognize failed:', e.response?.data || e.message);
        return null;
    }
}

async function identifySongFromUrl(bot, url) {
    const headers = _headers(bot);
    if (!headers || !url) return null;
    try {
        const { data } = await axios.get(`https://${HOST}/recognize/url`, {
            headers,
            params: { url },
            timeout: 30000,
        });
        return _parseResult(data);
    } catch (e) {
        console.error('[musicId] url recognize failed:', e.response?.data || e.message);
        return null;
    }
}

module.exports = { identifySong, identifySongFromUrl, isConfigured };

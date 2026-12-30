'use strict';
// Baileys version of Kord-AI's core/theme-patch.js: teaches the library the
// 'chat-theme' media type, so wallpapers get their own upload path and keys.
const crypto = require('crypto');

const MEDIA_TYPE = 'chat-theme';
const UPLOAD_PATH = '/mms/chat-wallpaper-image';
const HKDF_NAME = 'Chat Wallpaper'; // Baileys wraps it: "WhatsApp <name> Keys"
const HKDF_CONTEXT = `WhatsApp ${HKDF_NAME} Keys`;

async function patchWallpaperMedia(b = require('./baileys')) {
    const paths = b.MEDIA_PATH_MAP;
    const keys = b.MEDIA_HKDF_KEY_MAPPING;
    if (!paths || !keys || typeof b.getMediaKeys !== 'function') {
        throw new Error('This Baileys build does not expose its media maps; wallpaper upload cannot be patched.');
    }
    // Change the library's own objects. A copy would not affect the upload.
    paths[MEDIA_TYPE] = UPLOAD_PATH;
    keys[MEDIA_TYPE] = HKDF_NAME;

    // Ask the library to derive keys and compare with our own derivation.
    const probe = crypto.randomBytes(32);
    const got = await b.getMediaKeys(probe, MEDIA_TYPE);
    const want = Buffer.from(crypto.hkdfSync('sha256', probe, Buffer.alloc(32), HKDF_CONTEXT, 112));
    if (!Buffer.from(got.cipherKey).equals(want.subarray(16, 48))) {
        throw new Error('Baileys did not use the patched wallpaper key context.');
    }
    return { uploadMediaType: MEDIA_TYPE, uploadPath: paths[MEDIA_TYPE], hkdfContext: HKDF_CONTEXT, fallback: 'no' };
}

module.exports = { patchWallpaperMedia, MEDIA_TYPE, UPLOAD_PATH, HKDF_CONTEXT };

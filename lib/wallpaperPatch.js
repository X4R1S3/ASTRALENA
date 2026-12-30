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
const crypto = require('crypto');

const MEDIA_TYPE = 'chat-theme';
const UPLOAD_PATH = '/mms/chat-wallpaper-image';
const HKDF_NAME = 'Chat Wallpaper';
const HKDF_CONTEXT = `WhatsApp ${HKDF_NAME} Keys`;

async function patchWallpaperMedia(b = require('./baileys')) {
    const paths = b.MEDIA_PATH_MAP;
    const keys = b.MEDIA_HKDF_KEY_MAPPING;
    if (!paths || !keys || typeof b.getMediaKeys !== 'function') {
        throw new Error('This Baileys build does not expose its media maps; wallpaper upload cannot be patched.');
    }
    paths[MEDIA_TYPE] = UPLOAD_PATH;
    keys[MEDIA_TYPE] = HKDF_NAME;

    const probe = crypto.randomBytes(32);
    const got = await b.getMediaKeys(probe, MEDIA_TYPE);
    const want = Buffer.from(crypto.hkdfSync('sha256', probe, Buffer.alloc(32), HKDF_CONTEXT, 112));
    if (!Buffer.from(got.cipherKey).equals(want.subarray(16, 48))) {
        throw new Error('Baileys did not use the patched wallpaper key context.');
    }
    return { uploadMediaType: MEDIA_TYPE, uploadPath: paths[MEDIA_TYPE], hkdfContext: HKDF_CONTEXT, fallback: 'no' };
}

module.exports = { patchWallpaperMedia, MEDIA_TYPE, UPLOAD_PATH, HKDF_CONTEXT };

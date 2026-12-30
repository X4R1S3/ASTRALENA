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
const https = require('https');
const { syncBuiltinESMExports } = require('module');

(async () => {
    const seen = [];
    const stop = (url) => { seen.push(String(url)); throw new Error('dry run: request blocked'); };
    https.request = (a, b) => stop(a?.href || (typeof a === 'string' ? a : `https://${a.hostname}${a.path}`));
    syncBuiltinESMExports();
    globalThis.fetch = async (url) => stop(url?.url || url);

    const b = require('../lib/baileys');
    await b.__load();
    const { patchWallpaperMedia, MEDIA_TYPE, UPLOAD_PATH } = require('../lib/wallpaperPatch');
    const imageBefore = [b.MEDIA_PATH_MAP.image, b.MEDIA_HKDF_KEY_MAPPING.image];
    const key = crypto.randomBytes(32);
    const keysBefore = Buffer.from((await b.getMediaKeys(key, 'image')).cipherKey);

    console.log(await patchWallpaperMedia(b));

    const keysAfter = Buffer.from((await b.getMediaKeys(key, 'image')).cipherKey);
    const imageSame = keysBefore.equals(keysAfter)
        && imageBefore[0] === b.MEDIA_PATH_MAP.image && imageBefore[1] === b.MEDIA_HKDF_KEY_MAPPING.image;

    const quiet = { info() {}, warn() {}, error() {}, debug() {}, trace() {} };
    quiet.child = () => quiet;
    const upload = b.getWAUploadToServer(
        { customUploadHosts: [], logger: quiet, options: {} },
        async () => ({ hosts: [{ hostname: 'dryrun.invalid', maxContentLengthBytes: 1e8 }], auth: 'dryrun' }),
    );
    for (const mediaType of [MEDIA_TYPE, 'image']) {
        await upload(__filename, { mediaType, fileEncSha256B64: 'AAAA' }).catch(() => {});
    }
    const wallpaperPath = seen.some((u) => u.includes(UPLOAD_PATH));
    const imagePath = seen.some((u) => u.includes('/mms/image'));
    console.log('wallpaper upload path ok:', wallpaperPath);
    console.log('normal image path ok   :', imagePath);
    console.log('normal image keys same :', imageSame);
    process.exit(wallpaperPath && imagePath && imageSame ? 0 : 1);
})().catch((e) => { console.log('DRY RUN FAILED:', e.message); process.exit(1); });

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

const sharp = require('sharp');

async function stickerPrint(buffer) {
    const pixels = await sharp(buffer, { pages: 1 })
        .flatten({ background: '#808080' })
        .resize(16, 16, { fit: 'fill' })
        .removeAlpha()
        .raw()
        .toBuffer();
    return `v:${pixels.toString('base64')}`;
}

function samePrint(a, b) {
    const x = Buffer.from(a.slice(2), 'base64');
    const y = Buffer.from(b.slice(2), 'base64');
    if (!x.length || x.length !== y.length) return false;
    let total = 0;
    for (let i = 0; i < x.length; i++) total += Math.abs(x[i] - y[i]);
    return total / x.length < 6;
}

module.exports = { stickerPrint, samePrint };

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

const { guard, getInputImage, sendImage } = require('../../lib/imageKit');
const fx = require('../../lib/imageFx');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'remini',
    aliases: ['upscale', 'hd'],
    category: 'image',
    reactions: { start: '📷' },
    description: 'Enlarge and sharpen an image (scale 2-4).',
    usage: '.hd [2|3|4] (reply to an image)',

    async execute(bot, m, args) {
        return guard(m, async () => {
            const scaleArg = args.find(a => /^[234]$/.test(a));
            const { buffer } = await getInputImage(bot, m, args, { requireImage: true, maxSide: 1600 });
            const out = await fx.upscale(buffer, scaleArg ? Number(scaleArg) : 2);
            await sendImage(bot, m, out.buffer, {
                mimetype: 'image/jpeg',
                caption: `*Upscaled ${out.scale}x* (${out.width}x${out.height})\n${CAPTION}`,
            });
        });
    },
};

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
    name: 'triggered',
    aliases: ['trigger', 'trigger-meme'],
    category: 'image',
    reactions: { start: '✏️' },
    description: 'Create an animated TRIGGERED meme of the replied user or picture.',
    usage: '.triggered (reply to a user or a photo)',

    async execute(bot, m, args) {
        return guard(m, async () => {
            const { buffer } = await getInputImage(bot, m, args);
            const { video, still } = await fx.triggered(buffer);
            if (video) {
                await bot.sock.sendMessage(m.chat, {
                    video,
                    mimetype: 'video/mp4',
                    gifPlayback: true,
                    caption: CAPTION,
                }, { quoted: m });
            } else {
                await sendImage(bot, m, still, { mimetype: 'image/jpeg' });
            }
        });
    },
};

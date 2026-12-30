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
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'sketcher',
    alias: ['sketch', 'pencil', 'draw'],
    desc: 'Convert image to pencil sketch',
    category: 'utils',
    reactions: { start: '😄' },

    execute: async (sock, m, { reply }) => {
        if (!m.quoted || !m.quoted.mtype?.includes('image')) {
            return await reply(' _*Reply to an image*_');
        }

        try {
            await reply('✪ _*Creating pencil sketch...*_');

            const buffer = await m.quoted.download();
            if (!buffer || buffer.length < 1000) {
                return await reply('✘ _*Failed to download image*_');
            }

            const metadata = await sharp(buffer).metadata();
            const width = Math.min(metadata.width, 1200);
            const height = Math.round(width * (metadata.height / metadata.width));

            const grayscale = await sharp(buffer)
                .resize(width, height, { fit: 'inside' })
                .grayscale()
                .toBuffer();

            const inverted = await sharp(grayscale)
                .negate()
                .toBuffer();

            const blurred = await sharp(inverted)
                .blur(5) 
                .toBuffer();

            const sketch = await sharp(grayscale)
                .composite([{
                    input: blurred,
                    blend: 'color-dodge' 
                }])
                .toBuffer();

            await sock.sendMessage(m.chat, {
                image: sketch,
                mimetype: 'image/png',
                caption: '✏️ `Pencil Sketch!`'
            }, { quoted: m });

        } catch (err) {
            console.error('[SKETCHER ERROR]', err);
            return await reply('❌ Error: ' + (err.message || err));
        }
    }
};

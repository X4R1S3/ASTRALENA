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
const { downloadContentFromMessage } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');
 
module.exports = {
    commands:    ['tojpeg', 'toimg', 'stickertoimg', 'unwebp'],
    category: 'media',
    reactions: { start: '🏈' },
    description: 'Convert sticker to JPEG image',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const ctx        = message.message?.extendedTextMessage?.contextInfo;
        const quoted     = ctx?.quotedMessage;
        const stickerMsg = quoted?.stickerMessage || message.message?.stickerMessage;
        if (!stickerMsg) {
            return sock.sendMessage(message.chat, {
                text: 'Reply to a sticker with .tojpeg to convert it.',
                contextInfo
            }, { quoted: message });
        }
        try {
            const stream = await downloadContentFromMessage(stickerMsg, 'sticker');
            let buf = Buffer.from([]);
            for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
            await sock.sendMessage(message.chat, {
                image:    buf,
                mimetype: 'image/webp',
                caption:  '*Sticker converted to image*',
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(message.chat, { text: `Conversion failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

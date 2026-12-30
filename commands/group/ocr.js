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
const { downloadContentFromMessage } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');
 
module.exports = {
    commands:    ['ocr', 'readtext', 'textfromimage'],
    category: 'group',
    reactions: { start: '🍰' },
    description: 'Extract text from an image (OCR)',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage
            || message.message?.imageMessage;
        const imgMsg = quoted?.imageMessage || (message.message?.imageMessage);
        if (!imgMsg) {
            return sock.sendMessage(message.chat, {
                text: 'Please reply to an image to extract its text.\nExample: Reply to image with .ocr',
                contextInfo
            }, { quoted: message });
        }
        await sock.sendMessage(message.chat, { text: 'Extracting text from image...', contextInfo }, { quoted: message });
        try {
            const stream = await downloadContentFromMessage(imgMsg, 'image');
            let buf = Buffer.from([]);
            for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
            const b64 = buf.toString('base64');
            const { data } = await axios.post(
                'https://api.ocr.space/parse/image',
                `base64Image=data:image/jpeg;base64,${b64}&language=eng&isOverlayRequired=false`,
                {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'apikey': 'helloworld' },
                    timeout: 30000
                }
            );
            const text = data?.ParsedResults?.[0]?.ParsedText?.trim();
            if (!text) throw new Error('No text detected in image.');
            await sock.sendMessage(message.chat, {
                text: `*Extracted Text:*\n\n${text}`,
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(message.chat, { text: `OCR failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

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

const { downloadContentFromMessage } = require('./baileys');

const TYPE_MAP = {
    image: 'imageMessage',
    video: 'videoMessage',
    audio: 'audioMessage',
    document: 'documentMessage',
    sticker: 'stickerMessage',
};

async function dlBuffer(message, type) {
    const content = message?.message || message;
    const key = TYPE_MAP[type] || `${type}Message`;
    const node = content?.[key] || content?.viewOnceMessage?.message?.[key] || content?.ephemeralMessage?.message?.[key];
    if (!node) throw new Error(`No ${type} media found`);
    const stream = await downloadContentFromMessage(node, type === 'sticker' ? 'sticker' : type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
}

module.exports = { dlBuffer, TYPE_MAP };

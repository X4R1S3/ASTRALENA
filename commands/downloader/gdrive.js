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
const { quotedUrl } = require('../../lib/quotedUrl');
const { CAPTION } = require('../../lib/captionEngine');
 
module.exports = {
    commands:    ['gdrive', 'googledrive', 'gdl'],
    category: 'downloader',
    reactions: { start: '🐸' },
    description: 'Get direct download link from Google Drive',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const url = args[0] || quotedUrl(message);
        if (!url || !url.includes('drive.google.com')) {
                return sock.sendMessage(message.chat, {
                    text: 'Please provide a Google Drive URL.\nExample: .gdrive https://drive.google.com/file/d/FILE_ID/view',
                contextInfo
            }, { quoted: message });
        }
        try {
            const idMatch = url.match(/[-\w]{25,}/);
            if (!idMatch) throw new Error('Could not extract file ID.');
            const fileId  = idMatch[0];
            const dlLink  = `https://drive.google.com/uc?export=download&id=${fileId}`;
            const confirm = `https://drive.google.com/uc?export=download&confirm=t&id=${fileId}`;
            const { headers } = await axios.head(dlLink, { timeout: 10000, maxRedirects: 3 });
            const fileName = (headers['content-disposition'] || '').match(/filename="?([^"]+)"?/)?.[1] || fileId;
            const size     = headers['content-length'] ? `${(parseInt(headers['content-length']) / 1024 / 1024).toFixed(2)} MB` : 'Unknown';
            await sock.sendMessage(message.chat, {
                    text: `Google Drive File\n\nName: ${fileName}\nSize: ${size}\nDownload: ${confirm}`,
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(message.chat, { text: `Google Drive failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

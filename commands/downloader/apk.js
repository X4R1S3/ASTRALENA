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
const { CAPTION } = require('../../lib/captionEngine');
 
module.exports = {
    commands:    ['apk', 'apkdl', 'getapk'],
    category: 'downloader',
    reactions: { start: '🐹' },
    description: 'Search and download an APK from Aptoide',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const query = args.join(' ');
        if (!query) {
                return sock.sendMessage(message.chat, {
                    text: 'Please provide an app name.\n\nExample: .apk whatsapp',
                contextInfo
            }, { quoted: message });
        }
 
        await sock.sendMessage(message.chat, { text: `Searching for *${query}*...`, contextInfo }, { quoted: message });
 
        try {
            const { data } = await axios.get(
                `http://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(query)}/limit=1`,
                {
                    timeout: 15000,
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                }
            );
 
            const list = data?.datalist?.list;
            if (!list?.length) {
                    return sock.sendMessage(message.chat, {
                        text: `No APK found for "*${query}*"`,
                    contextInfo
                }, { quoted: message });
            }
 
            const app    = list[0];
            const sizeMB = (app.size / 1048576).toFixed(2);
 
            await sock.sendMessage(message.chat, {
                document: { url: app.file.path_alt },
                fileName: `${app.name}.apk`,
                mimetype: 'application/vnd.android.package-archive',
                    caption:  `*${app.name}* - ${sizeMB} MB`,
                contextInfo
            }, { quoted: message });
        } catch (err) {
            console.error('[APK]', err.message);
                await sock.sendMessage(message.chat, {
                text: `APK download failed: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};

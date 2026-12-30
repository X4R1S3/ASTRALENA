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
    commands:    ['fetch', 'get'],
    category: 'group',
    reactions: { start: '🍇' },
    description: 'Fetch a URL and return its content or file',
    permission:  'public',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { contextInfo } = ctx;
        const jid    = message.key.remoteJid;
        const sender = message.key.participant || jid;
 
        const reply = (text) =>
            sock.sendMessage(jid, { text, contextInfo }, { quoted: message });
 
        try {
            let url = args.join(' ').trim();
 
            if (!url) {
                const quotedText =
                    message.message?.extendedTextMessage?.contextInfo?.quotedMessage
                        ?.conversation ||
                    message.message?.extendedTextMessage?.contextInfo?.quotedMessage
                        ?.extendedTextMessage?.text;
                url = (quotedText || '').trim();
            }
 
            if (!url || !/^https?:\/\//.test(url)) {
                return reply('âœ³ï¸ Provide a valid URL starting with http:// or https://');
            }
 
            const res = await axios.get(url, {
                responseType: 'arraybuffer',
                timeout:      15000,
            });
 
            const contentLength = parseInt(res.headers['content-length'] || '0', 10);
            if (contentLength > 100 * 1024 * 1024) {
                return reply(`âŒ File too large: ${(contentLength / 1024 / 1024).toFixed(1)} MB`);
            }
 
            const contentType = res.headers['content-type'] || '';
 
            if (!/text|json/.test(contentType)) {
                const fileName = url.split('/').pop().split('?')[0] || 'file';
                return sock.sendMessage(
                    jid,
                    {
                        document: Buffer.from(res.data),
                        fileName,
                        mimetype:    contentType,
                        contextInfo: { ...contextInfo, mentionedJid: [sender] },
                    },
                    { quoted: message }
                );
            }
 
            let txt = Buffer.from(res.data).toString('utf-8');
            try {
                txt = JSON.stringify(JSON.parse(txt), null, 2);
            } catch {
            }
 
            txt = txt.slice(0, 65536);
 
            return sock.sendMessage(
                jid,
                { text: txt, contextInfo: { ...contextInfo, mentionedJid: [sender] } },
                { quoted: message }
            );
 
        } catch (err) {
            console.error('[fetch]', err.message);
            return reply(`âŒ Error fetching URL:\n${err.message}`);
        }
    },
};

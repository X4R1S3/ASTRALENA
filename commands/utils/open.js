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

const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'open',
    alias: ['view', 'website', 'url'],
    desc: 'Create a website button that opens in-app',
    category: 'utils',
    reactions: { start: '😃' },

    execute: async (sock, m, { args, reply, prefix }) => {
        let fullText = args.join(' ').trim();

        if (!fullText && m.quoted) {
            const qtype = m.quoted.mtype || '';
            if (qtype === 'conversation' || qtype === 'extendedTextMessage') {
                fullText = m.quoted.body || m.quoted.text || '';
            }
        }

        if (!fullText) {
            return reply(
                `⚉ *Usage:* ${prefix}open <link> | <button text>\n\n` +
                `✪ *Example:*\n` +
                `${prefix}open https://crysnovax.link | Visit Site\n` +
                `${prefix}open https://youtube.com | Watch\n\n` +
                `🌐 _Opens in WhatsApp's in-app browser_`
            );
        }

        const parts = fullText.split('|').map(p => p.trim());
        let url = parts[0] || '';
        const buttonText = parts[1] || '☁︎ Open Link';

        if (!url.startsWith('http')) {
            url = 'https://' + url;
        }

        try {
            await sock.sendMessage(m.chat, {
                text: `♧ *${buttonText}*\n\n_*ⓘ secured link*_`,
                nativeFlow: [{
                    text: buttonText,
                    url: url,
                    useWebview: true
                }]
            }, { quoted: m });

        } catch (error) {
            console.error('[OPEN ERROR]', error.message || error);
            
            reply(`☁︎  *Link:* ${url}`);
        }
    }
};

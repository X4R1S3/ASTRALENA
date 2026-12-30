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
 
const SIGNS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
const EMOJIS = { aries:'â™ˆ',taurus:'â™‰',gemini:'â™Š',cancer:'â™‹',leo:'â™Œ',virgo:'â™',libra:'â™Ž',scorpio:'â™',sagittarius:'â™',capricorn:'â™‘',aquarius:'â™’',pisces:'â™“' };
 
module.exports = {
    commands:    ['horoscope', 'zodiac', 'horo'],
    category: 'economy',
    reactions: { start: '🦍' },
    description: 'Get daily horoscope for a zodiac sign',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, groupId, contextInfo }) => {
        const chatId = groupId || sender;
        const sign   = (args[0] || '').toLowerCase();
        if (!sign || !SIGNS.includes(sign)) {
            return sock.sendMessage(chatId, {
                text: `ðŸ”® *Usage:* .horoscope <sign>\n\n*Signs:* ${SIGNS.join(', ')}\n\nExample: .horoscope leo`,
                contextInfo
            }, { quoted: message });
        }
        try {
            const { data } = await axios.get(
                `https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${sign}&day=TODAY`,
                { timeout: 10000 }
            );
            const h    = data?.data;
            const date = h?.date || new Date().toDateString();
            const text = h?.horoscope_data || 'No horoscope available today.';
            await sock.sendMessage(chatId, {
                text: `${EMOJIS[sign]} *${sign.charAt(0).toUpperCase() + sign.slice(1)} Daily Horoscope*\nðŸ“… ${date}\n\n${text}`,
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(chatId, { text: `âŒ Horoscope failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

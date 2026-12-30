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
    commands:    ['crypto', 'coin', 'price'],
    category: 'economy',
    reactions: { start: '🐍' },
    description: 'Get live cryptocurrency prices',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, groupId, contextInfo }) => {
        const chatId = groupId || sender;
        const coins  = (args[0] || 'bitcoin,ethereum,solana').toLowerCase().replace(/\s+/g, ',');
        try {
            const { data } = await axios.get(
                `https://api.coingecko.com/api/v3/simple/price?ids=${coins}&vs_currencies=usd&include_24hr_change=true`,
                { timeout: 10000 }
            );
            if (!Object.keys(data).length) throw new Error('No coins found. Check the coin name.');
            const lines = Object.entries(data).map(([coin, v]) => {
                const price  = v.usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
                const change = v.usd_24h_change?.toFixed(2);
                const emoji  = change >= 0 ? 'ðŸ“ˆ' : 'ðŸ“‰';
                return `${emoji} *${coin.toUpperCase()}:* ${price}  (${change >= 0 ? '+' : ''}${change}% 24h)`;
            });
            await sock.sendMessage(chatId, {
                text: `ðŸ’° *Crypto Prices*\n\n${lines.join('\n')}`,
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(chatId, { text: `âŒ Crypto lookup failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};

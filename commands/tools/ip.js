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
    commands:    ['ip', 'iplookup', 'ipinfo'],
    category: 'tools',
    reactions: { start: '💜' },
    description: 'Look up information about any IP address',
    usage:       '.ip <address>',
    permission:  'public',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { contextInfo } = ctx;
        const jid = message.key.remoteJid;
        if (!args.length) {
            return sock.sendMessage(jid, { text: `âŒ *Usage:* \`.ip <address>\`\n_Example:_ \`.ip 8.8.8.8\``, contextInfo }, { quoted: message });
        }
        const ip = args[0].trim();
        try {
            const res = await axios.get(`http://ip-api.com/json/${encodeURIComponent(ip)}`, {
                params: { fields: 'status,message,country,regionName,city,zip,lat,lon,timezone,isp,org,as,query,mobile,proxy,hosting' },
                timeout: 8000
            });
            const d = res.data;
            if (d.status !== 'success') throw new Error(d.message || 'Lookup failed');
            await sock.sendMessage(jid, {
                text:
                    `ðŸŒ *IP Lookup: ${d.query}*\n\n` +
                    `ðŸ³ï¸ *Country:* ${d.country}\n` +
                    `ðŸ™ï¸ *City:* ${d.city}, ${d.regionName}\n` +
                    `ðŸ• *Timezone:* ${d.timezone}\n` +
                    `ðŸ“ *Coordinates:* ${d.lat}, ${d.lon}\n` +
                    `ðŸ¢ *ISP:* ${d.isp}\n` +
                    `ðŸ“± *Mobile:* ${d.mobile ? 'Yes' : 'No'}\n` +
                    `ðŸ•µï¸ *Proxy/VPN:* ${d.proxy ? 'âš ï¸ Yes' : 'No'}`,
                contextInfo
            }, { quoted: message });
        } catch (err) {
            await sock.sendMessage(jid, { text: `âŒ IP lookup failed: ${err.message}`, contextInfo }, { quoted: message });
        }
    }
};

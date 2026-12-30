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
const { CAPTION } = require('../../lib/captionEngine');
 
 
 
module.exports = {
    commands:    ['blocklist', 'listblock'],
    category: 'owner',
    reactions: { start: '💰' },
    description: 'Show the bot\'s blocked numbers list â€” owner only',
    permission:  'owner',
    group:       false,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        try {
            const blocklist = await sock.fetchBlocklist();
 
            if (!blocklist?.length) {
                return sock.sendMessage(sender, {
                    text: 'ðŸ”“ *No numbers are currently blocked*',
                    contextInfo
                }, { quoted: message });
            }
 
            let txt      = `ðŸš« *Blocked Numbers List*\n\nâ€¢ Total: ${blocklist.length}\n\nâ”Œâ”€â”€â”€âŠ·\n`;
            const mentions = [];
            for (const num of blocklist) {
                const n = num.split('@')[0];
                txt += `â–¢ @${n}\n`;
                mentions.push(`${n}@s.whatsapp.net`);
            }
            txt += 'â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€';
 
            await sock.sendMessage(sender, { text: txt, contextInfo }, { quoted: message });
        } catch (err) {
            console.error('[Blocklist]', err.message);
            await sock.sendMessage(sender, {
                text: `âŒ Failed to fetch blocklist: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};

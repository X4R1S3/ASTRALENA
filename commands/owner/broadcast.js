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
    commands:    ['broadcast', 'bc'],
    category: 'owner',
    reactions: { start: '🎁' },
    description: 'Broadcast a message to all groups the bot is in (owner only)',
    usage:       '.broadcast Your message here',
    permission:  'owner',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { jid, contextInfo } = ctx;
 
        const text = args.join(' ').trim();
        if (!text) {
            return sock.sendMessage(jid, {
                text: 'âŒ Provide a message to broadcast.\n\nExample: `.broadcast Hello everyone!`',
                contextInfo
            }, { quoted: message });
        }
 
        let groups;
        try {
            groups = await sock.groupFetchAllParticipating();
        } catch (e) {
            return sock.sendMessage(jid, { text: `âŒ Failed to fetch groups: ${e.message}`, contextInfo }, { quoted: message });
        }
 
        const groupJids = Object.keys(groups);
        if (!groupJids.length) {
            return sock.sendMessage(jid, { text: 'âŒ Bot is not in any groups.', contextInfo }, { quoted: message });
        }
 
        await sock.sendMessage(jid, {
            text: `ðŸ“¢ Broadcasting to *${groupJids.length}* group(s)â€¦`,
            contextInfo
        }, { quoted: message });
 
        let sent = 0, failed = 0;
        for (const g of groupJids) {
            try {
                await sock.sendMessage(g, { text: `ðŸ“¢ *Broadcast*\n\n${text}` });
                sent++;
                await new Promise(r => setTimeout(r, 800));
            } catch {
                failed++;
            }
        }
 
        await sock.sendMessage(jid, {
            text: `âœ… Broadcast complete.\nâ€¢ Sent: *${sent}*\nâ€¢ Failed: *${failed}*`,
            contextInfo
        });
    }
};

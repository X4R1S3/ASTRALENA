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
    commands:    ['ship', 'couple', 'love'],
    category: 'fun',
    reactions: { start: '🌻' },
    description: 'Calculate love compatibility between two people',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, groupId, contextInfo }) => {
        const chatId = groupId || sender;
        const parts  = args.join(' ').split(/\s+and\s+|\s*,\s*|\s+&\s+/i);
        let p1 = parts[0]?.trim();
        let p2 = parts[1]?.trim();
 
        const mentions = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        if (mentions.length >= 2) {
            p1 = `@${mentions[0].split('@')[0]}`;
            p2 = `@${mentions[1].split('@')[0]}`;
        } else if (!p1 || !p2) {
            return sock.sendMessage(chatId, {
                text: 'ðŸ’• Usage: .ship <name1> and <name2>\nOr mention two people: .ship @person1 @person2',
                contextInfo
            }, { quoted: message });
        }
 
        const seed = (p1 + p2).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
        const pct  = seed % 101;
        const bar  = 'ðŸ’—'.repeat(Math.floor(pct / 10)) + 'ðŸ–¤'.repeat(10 - Math.floor(pct / 10));
        const msg  = pct >= 80 ? 'ðŸ’ Perfect match! Get married already!' :
                     pct >= 60 ? 'ðŸ’• Great chemistry!' :
                     pct >= 40 ? 'ðŸ˜Š Pretty good!' :
                     pct >= 20 ? 'ðŸ¤” Could work with effort.' : 'ðŸ’” Not a great match.';
 
        await sock.sendMessage(chatId, {
            text: `ðŸ’• *Ship Results*\n\nðŸ‘« ${p1} + ${p2}\n\n${bar}\nâ¤ï¸ *${pct}% Compatible*\n\n${msg}`,
            mentions: mentions,
            contextInfo
        }, { quoted: message });
    }
};

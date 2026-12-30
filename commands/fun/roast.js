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
 
const roasts = [
    "You're the human equivalent of a participation trophy.",
    "I'd roast you, but my mom said I'm not allowed to burn trash.",
    "You have something on your chin... no, the third one.",
    "I'd explain it to you, but I don't have crayons.",
    "You're like a cloud. When you disappear, it's a beautiful day.",
    "I'd agree with you but then we'd both be wrong.",
    "You're proof that evolution can go in reverse.",
    "Your secrets are safe with me. I never even listen when you talk.",
    "If laughter is the best medicine, your face must be curing diseases.",
    "You're not stupid â€” you just have bad luck thinking."
];
 
module.exports = {
    commands:    ['roast'],
    category: 'fun',
    reactions: { start: '🌹' },
    description: 'Roast someone (all in good fun!)',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, groupId, contextInfo }) => {
        const chatId  = groupId || sender;
        const mention = message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
        const target  = mention ? `@${mention.split('@')[0]}` : (args[0] ? args[0] : 'you');
        const r       = roasts[Math.floor(Math.random() * roasts.length)];
        await sock.sendMessage(chatId, {
            text: `ðŸ”¥ *Roasting ${target}*\n\n${r}\n\n_ðŸ˜‚ All jokes, no harm! â€” ASTRALENA AI_`,
            mentions: mention ? [mention] : [],
            contextInfo
        }, { quoted: message });
    }
};

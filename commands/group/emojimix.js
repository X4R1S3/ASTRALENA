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
    commands:    ['emojimix', 'mixemoji', 'emojiblend'],
    category: 'group',
    reactions: { start: '🍎' },
    description: 'Mix two emojis together using Google Kitchen',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, groupId, contextInfo }) => {
        const chatId = groupId || sender;
        const parts  = args.join(' ').split(/\s+/);
        const e1     = parts[0];
        const e2     = parts[1];
        if (!e1 || !e2) {
            return sock.sendMessage(chatId, {
                text: 'ðŸŽ¨ Usage: .emojimix <emoji1> <emoji2>\nExample: .emojimix ðŸ˜‚ ðŸ”¥',
                contextInfo
            }, { quoted: message });
        }
        try {
            const cp1 = [...e1][0].codePointAt(0).toString(16).toLowerCase();
            const cp2 = [...e2][0].codePointAt(0).toString(16).toLowerCase();
            const url = `https://www.gstatic.com/android/keyboard/emojikitchen/20201001/u${cp1}/u${cp1}_u${cp2}.png`;
            const { data } = await axios.get(url, { responseType: 'arraybuffer', timeout: 10000 });
            await sock.sendMessage(chatId, {
                image:   Buffer.from(data),
                caption: `ðŸŽ¨ *Emoji Mix: ${e1} + ${e2}*`,
                contextInfo
            }, { quoted: message });
        } catch {
            await sock.sendMessage(chatId, {
                text: `âŒ This emoji combination is not available.\nTry other emojis like: ðŸ˜‚ ðŸ”¥, ðŸ± ðŸŒˆ, ðŸŽƒ ðŸ‘»`,
                contextInfo
            }, { quoted: message });
        }
    }
};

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
 
const DAILY_VERSES = [
    'john 3:16','psalm 23:1','proverbs 3:5-6','philippians 4:13',
    'romans 8:28','isaiah 40:31','jeremiah 29:11','psalm 46:1',
    'matthew 6:33','john 14:6','genesis 1:1','1 corinthians 13:4-7',
    'psalm 27:1','romans 12:2','hebrews 11:1','matthew 11:28',
];
 
module.exports = {
    commands:    ['bible', 'verse', 'scripture'],
    category: 'economy',
    reactions: { start: '🐦' },
    description: 'Look up a Bible verse or get a random daily verse',
    usage:       '.bible [reference]',
    permission:  'public',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { contextInfo } = ctx;
        const jid = message.key.remoteJid;
        const ref = args.length ? args.join(' ') : DAILY_VERSES[Math.floor(Math.random() * DAILY_VERSES.length)];
        try {
            const res = await axios.get(`https://bible-api.com/${encodeURIComponent(ref)}`, { timeout: 10000 });
            const { reference, text, translation_name } = res.data;
            if (!text) throw new Error('Not found');
            await sock.sendMessage(jid, {
                text: `âœï¸ *${reference}*\n\n_${text.trim()}_\n\nðŸ“– Translation: ${translation_name || 'KJV'}`,
                contextInfo
            }, { quoted: message });
        } catch {
            await sock.sendMessage(jid, {
                text: `âŒ Verse not found for *"${ref}"*.\n\nTry: \`.bible john 3:16\` or just \`.bible\``,
                contextInfo
            }, { quoted: message });
        }
    }
};

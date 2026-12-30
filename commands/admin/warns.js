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

const fs = require('fs-extra');
const { getTarget } = require('../../lib/getTarget');
const { CAPTION } = require('../../lib/captionEngine');

const WARN_PATH = './database/warnings.json';

function loadDB() {
    try { return JSON.parse(fs.readFileSync(WARN_PATH, 'utf8')); } catch { return {}; }
}

const MAX_WARNS = 5;

module.exports = {
    name: 'warns',
    aliases: ['checkwarn', 'warnlist'],
    category: 'admin',
    reactions: { start: '🦊' },
    description: 'Check warnings for a user. Tag or reply to their message.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const target = getTarget(m) || m.sender.replace(/:[0-9]+@/, '@');

        const db  = loadDB();
        const key = `${m.chat}_${target}`;
        const rec = db[key];

        if (!rec || rec.count === 0) {
            return await bot.sendMessage(m.chat, {
                text: `✅ @${target.split('@')[0]} has no warnings.`,
                mentions: [target]
            });
        }

        const count   = rec.count || 0;
        const history = rec.history || [];

        let historyText = '';
        history.forEach((h, i) => {
            historyText += `\n${i + 1}. 📝 ${h.reason}\n   🛡 By: ${h.issuerName || h.issuer?.split('@')[0] || 'Unknown'}\n   🕐 ${h.time}`;
        });

        await bot.sendMessage(m.chat, {
            text:
`⚠️ *WARN RECORD*
👤 User: @${target.split('@')[0]}
📊 Warnings: ${count}/${MAX_WARNS}
${historyText}`,
            mentions: [target]
        });
    }
};

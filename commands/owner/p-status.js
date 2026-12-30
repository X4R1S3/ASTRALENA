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

const os = require('os');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'p-status',
    aliases: ['pstatus'],
    category: 'owner',
    description: 'Show a PM2-style process status card for the bot. Owner only.',
    reactions: { start: '🧡' },
    ownerOnly: true,

    async execute(bot, m, args) {
        try {
            const config = bot.config || {};
            const botName = config.settings?.botName || config.botName || 'ASTRALENA-AI';

            let version = '3.0.0';
            try {
                version = require(path.join(process.cwd(), 'package.json')).version || version;
            } catch {}

            const cpuPct = (os.loadavg()[0] * 10).toFixed(0);
            const memMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

            const upSec = process.uptime();
            let uptimeStr;
            if (upSec < 3600) uptimeStr = `${Math.floor(upSec / 60)}m`;
            else if (upSec < 86400) uptimeStr = `${Math.floor(upSec / 3600)}h`;
            else uptimeStr = `${Math.floor(upSec / 86400)}d`;

            const restarts = typeof bot.restartCount === 'number' ? bot.restartCount : 0;

            const text =
                `*✳️ Bot Status*\n\n` +
                `*Process #0*: ${botName}\n` +
                `✓ *Status*: online\n` +
                `≡ *Mode*: fork\n` +
                `≡ *CPU*: ${cpuPct}%\n` +
                `≡ *Memory*: ${memMb}mb\n` +
                `≡ *Uptime*: ${uptimeStr}\n` +
                `≡ *Version*: ${version}\n` +
                `≡ *Restarts*: ${restarts}`;

            await m.reply(text);
        } catch (e) {
            console.error('[P-STATUS]', e.message);
            await m.reply(`Failed: ${e.message}`);
        }
    }
};

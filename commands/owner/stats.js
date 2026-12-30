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
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'stats',
    aliases: ['check'],
    category: 'owner',
    description: 'Display bot statistics as a poll result. Owner only.',
    reactions: { start: '😍' },
    ownerOnly: true,

    async execute(bot, m, args) {
        try {
            const sock = bot.sock;
            const config = bot.config;

            const botName = config?.settings?.botName || config?.botName || 'ASTRALENA-AI V3.0';

            const up = process.uptime();
            const days = Math.floor(up / 86400);
            const hours = Math.floor((up % 86400) / 3600);
            const minutes = Math.floor((up % 3600) / 60);
            const seconds = Math.floor(up % 60);
            const uptimeStr = `${days}d ${hours}h ${minutes}m ${seconds}s`;

            const memoryUsed = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
            const memoryTotal = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
            const cpuUsage = (os.loadavg()[0] * 10).toFixed(1);
            const msgCount = global.astralenaStats?.messages || 0;
            const cmdCount = global.astralenaStats?.commands || 0;

            const slowBar = (n) => Math.min(Math.floor(Math.log2((n || 0) + 1) * 3), 999);

            const platform = os.platform();
            const nodeVersion = process.version;

            await sock.sendMessage(m.chat, {
                pollResult: {
                    name: `𝌆  ${botName.toUpperCase()} STATs 彡`,
                    votes: [
                        { name: `𝍖 Messages: ${msgCount.toLocaleString()}`, voteCount: slowBar(msgCount) },
                        { name: `♧ Commands: ${cmdCount.toLocaleString()}`, voteCount: slowBar(cmdCount) },
                        { name: `⎙ Memory: ${memoryUsed}MB / ${memoryTotal}GB`, voteCount: Math.floor(memoryUsed) },
                        { name: `☁︎  CPU: ${cpuUsage}%`, voteCount: Math.floor(cpuUsage) },
                        { name: `ⓘ Uptime: ${uptimeStr}`, voteCount: Math.floor(up / 3600) },
                        { name: `☢︎ Node: ${nodeVersion} | ${platform}`, voteCount: 1 }
                    ],
                    pollType: 0
                }
            }, { quoted: m });

        } catch (e) {
            console.error('[STATS]', e.message);
            await m.reply(`\`×͜× Stats failed: ${e.message} ×͜×\``);
        }
    }
};

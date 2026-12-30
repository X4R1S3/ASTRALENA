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

const tz = require('../../lib/timezone');
const { CAPTION } = require('../../lib/captionEngine');

function fmtUptime(totalSeconds) {
    const t = Math.floor(totalSeconds);
    const parts = [
        [Math.floor(t / 86400), 'd'],
        [Math.floor((t % 86400) / 3600), 'h'],
        [Math.floor((t % 3600) / 60), 'm'],
        [t % 60, 's'],
    ].filter(([n]) => n > 0).map(([n, u]) => `${n}${u}`);
    return parts.length ? parts.join(' ') : '0s';
}

module.exports = {
    name: 'runtime',
    aliases: ['rt', 'status'],
    category: 'general',
    reactions: { start: '❄️' },
    description: 'Show the bot runtime status — uptime, memory, process ID, time, Node version, platform',

    async execute(bot, m) {
        const uptime = fmtUptime(process.uptime());
        const memory = (process.memoryUsage().rss / 1024 / 1024).toFixed(2);
        const time   = new Date().toLocaleString('en-US', { timeZone: tz.get() });

        return m.reply(
`*ASTRALENA RUNTIME STATUS*

 _Uptime ➪_ \`\`\`${uptime}\`\`\`

 _Memory ➪_ \`\`\`${memory} MB\`\`\`

 _Process ID ➪_ \`\`\`${process.pid}\`\`\`

 _Time ➪_ \`\`\`${time}\`\`\`

 _Node ➪_ \`\`\`${process.version}\`\`\`

 _Platform ➪_ \`\`\`${os.platform()}\`\`\`

 _Bot is running perfectly!_`);
    },
};

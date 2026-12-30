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

const axios = require('axios');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'listrepo',
    category: 'owner',
    reactions: { start: '❤️' },
    description: 'List repositories under your configured GitHub account. Requires GITHUB_TOKEN env var.',
    ownerOnly: true,

    async execute(bot, m) {
        const token = process.env.GITHUB_TOKEN;
        if (!token) return await m.reply('❌ GITHUB_TOKEN is not configured.');

        try {
            const res = await axios.get('https://api.github.com/user/repos', {
                headers: { Authorization: `token ${token}`, Accept: 'application/vnd.github+json' },
                params: { per_page: 30, sort: 'updated' }
            });

            if (!res.data.length) return await m.reply('📭 No repositories found.');

            const text = res.data.map((r, i) => `${i + 1}. *${r.name}* (${r.private ? 'private' : 'public'})\n   ${r.html_url}`).join('\n\n');
            await m.reply(`*📋 YOUR REPOSITORIES (${res.data.length})*\n\n${text}`);
        } catch (err) {
            const msg = err.response?.data?.message || err.message;
            await m.reply(`❌ Failed to fetch repos: ${msg}`);
        }
    },
};

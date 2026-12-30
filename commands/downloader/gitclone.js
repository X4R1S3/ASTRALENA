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
 
const { quotedUrl } = require('../../lib/quotedUrl');
const { CAPTION } = require('../../lib/captionEngine');
const GH_REGEX = /(?:https|git)(?::\/\/|@)github\.com[\/:]([^\/:]+)\/(.+)/i;
 
module.exports = {
    commands:    ['gitclone'],
    category: 'downloader',
    reactions: { start: '🐵' },
    description: 'Download a GitHub repository as a ZIP file',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const repoUrl = args[0] || quotedUrl(message);
        if (!repoUrl) {
            return sock.sendMessage(message.chat, {
                text: `Please provide a GitHub URL.\nExample: .gitclone https://github.com/AstralenaAI/ASTRALENA AI`,
                contextInfo
            }, { quoted: message });
        }
 
        if (!GH_REGEX.test(repoUrl)) {
            return sock.sendMessage(message.chat, {
                    text: 'Invalid GitHub link.',
                contextInfo
            }, { quoted: message });
        }
 
        const [, user, repo] = repoUrl.match(GH_REGEX);
        const cleanRepo = repo.replace(/\.git$/, '');
        const url = `https://api.github.com/repos/${user}/${cleanRepo}/zipball`;
 
        await sock.sendMessage(message.chat, {
            text: 'Fetching repository, please wait...',
            contextInfo
        }, { quoted: message });
 
        try {
            const fetch    = (await import('node-fetch')).default;
            const response = await fetch(url, { method: 'HEAD' });
            const cd       = response.headers.get('content-disposition') || '';
            const filename = cd.match(/attachment; filename=(.*)/)?.[1] || `${cleanRepo}.zip`;
 
            await sock.sendMessage(message.chat, {
                document: { url },
                fileName: filename,
                mimetype: 'application/zip',
                    caption:  `*${user}/${cleanRepo}*\n_Downloaded via ${process.env.BOT_NAME || 'ASTRALENA AI'}_`,
                contextInfo
            }, { quoted: message });
        } catch (err) {
            console.error('[GitClone]', err.message);
                await sock.sendMessage(message.chat, {
                    text: `Failed to download repository.\n${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};

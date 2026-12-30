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

const { saveAndLoad, listPlugins } = require('../../lib/pluginManager');
const { CAPTION } = require('../../lib/captionEngine');

function extractLinks(text) {
    const found = String(text || '').match(/https?:\/\/\S+/gi) || [];
    const cleaned = found.map(u => u.replace(/[)\]}>,.;'"]+$/, ''));
    return [...new Set(cleaned)];
}

module.exports = {
    name: 'install',
    aliases: ['installplugin', 'plugin'],
    category: 'owner',
    reactions: { start: '👀' },
    description: 'Install one or more external command plugins from GitHub Gist/raw links',
    usage: '.install <link> [more links...] (or reply to a message containing the link(s))',
    ownerOnly: true,

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();

        if (sub === 'list' || sub === 'ls') {
            const plugins = listPlugins(bot);
            if (!plugins.length) return await m.reply('No plugins installed.');
            const text = plugins
                .map((cmd, i) => `${i + 1}. ${bot.prefix}${cmd.name}${cmd.source ? `\n   ${cmd.source}` : ''}`)
                .join('\n');
            return await m.reply(`Installed plugins:\n${text}\n\nTotal: ${plugins.length}`);
        }

        const rawText = sub === 'help' ? '' : (args.join(' ').trim()
            || m.msg?.contextInfo?.quotedMessage?.conversation
            || m.msg?.contextInfo?.quotedMessage?.extendedTextMessage?.text
            || '');

        const links = extractLinks(rawText);

        if (!links.length) {
            return await m.reply(
                `Plugin installer\n\n` +
                `Usage:\n` +
                `${bot.prefix}install <link> [more links...]\n` +
                `${bot.prefix}install list\n` +
                `(or reply to a message containing the link(s) with ${bot.prefix}install)\n\n` +
                `Supported links:\n` +
                `GitHub Gist, raw GitHub file, or github.com/.../blob/... JS file.`
            );
        }

        for (const link of links) {
            let label = link;
            try {
                const result = await saveAndLoad(bot, link, (name) => { label = name; });
                if (result.skipped) continue;
                await m.reply(`${result.command.name} Installed`);
            } catch (e) {
                await m.reply(`${label} failed: ${e.message}`);
            }
        }
    }
};
        

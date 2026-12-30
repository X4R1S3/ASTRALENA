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

const { listPlugins } = require('../../lib/pluginManager');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'listplugins',
    aliases: ['plugins', 'pluginlist'],
    category: 'general',
    reactions: { start: '✨' },
    description: 'Show all installed plugins',
    usage: '.listplugins',

    async execute(bot, m, args) {
        const plugins = listPlugins(bot);
        if (!plugins.length) {
            return await m.reply(`📦 No plugins installed.\n\nUse ${bot.prefix}install <link> to add one.`);
        }

        const text = plugins
            .map((cmd, i) => {
                const aliases = cmd.aliases || cmd.alias || [];
                const aliasList = (Array.isArray(aliases) ? aliases : [aliases]).filter(Boolean);
                const aliasStr = aliasList.length ? ` (${aliasList.map(a => bot.prefix + a).join(', ')})` : '';
                const sourceStr = cmd.source ? `\n   ${cmd.source}` : '';
                return `${i + 1}. ${bot.prefix}${cmd.name}${aliasStr}${sourceStr}`;
            })
            .join('\n');

        return await m.reply(`📦 *Installed Plugins* (${plugins.length})\n\n${text}`);
    }
};

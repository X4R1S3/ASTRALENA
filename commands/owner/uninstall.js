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

const { removePlugin, listPlugins } = require('../../lib/pluginManager');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'uninstall',
    aliases: ['remove', 'removeplugin', 'uninstallplugin', 'delplugin'],
    category: 'owner',
    reactions: { start: '😋' },
    description: 'Remove an installed external command plugin',
    ownerOnly: true,

    async execute(bot, m, args) {
        const name = args[0]?.toLowerCase();

        if (!name || name === 'list') {
            const plugins = listPlugins(bot);
            const list = plugins.length
                ? '\n\nInstalled:\n' + plugins.map((cmd, i) => `${i + 1}. ${bot.prefix}${cmd.name}`).join('\n')
                : '';
            return await m.reply(`Usage: ${bot.prefix}uninstall <command name>${list}`);
        }

        try {
            const command = await removePlugin(bot, name);
            if (!command) return await m.reply(`Plugin "${name}" is not installed.`);
            return await m.reply(`Plugin removed: ${bot.prefix}${command.name}`);
        } catch (e) {
            return await m.reply(`Plugin remove failed: ${e.message}`);
        }
    }
};

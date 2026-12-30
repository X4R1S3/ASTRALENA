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

const { jidNormalizedUser } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');
function _isOwner(sender, bot) {
    return bot.permission.isOwner(sender);
}
function _isMod(sender, bot) {
    if (_isOwner(sender, bot)) return true;
    const sp = sender.split('@')[0].replace(/[^0-9]/g, '');
    return (bot.config.mods || []).some(m => {
        const mp = m.replace(/[^0-9]/g, '');
        return mp && (sp === mp || sp.endsWith(mp) || mp.endsWith(sp));
    });
}
const { getTarget } = require('../../lib/getTarget');
const { loadDB, saveDB, getUser } = require('../../lib/economyEngine');

module.exports = {
    name: 'setlevel',
    category: 'economy',
    reactions: { start: '🌟' },
    description: '[OWNER] Set a user\'s level. Usage: .setlevel @user <level>',

    async execute(bot, m, args) {
        if (!_isOwner(m.sender, bot))
            return await m.reply(`❌ Owner only.`);

        const targetJid = getTarget(m);
        const level     = parseInt(args[1] || args[0]);
        if (!targetJid || isNaN(level) || level < 0) return await m.reply(`Usage: *.setlevel @user <level>*`);

        const db = loadDB();
        const target = getUser(db, targetJid);
        target.level = level;
        saveDB(db);
        await m.reply(`✅ Set @${targetJid.split('@')[0]}'s level to *${level}*`);
    }
};

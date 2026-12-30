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
const fs = require('fs-extra');

module.exports = {
    name: 'reseteconomy',
    aliases: ['ecoreset'],
    category: 'economy',
    reactions: { start: '🌸' },
    description: '[OWNER] Wipe ALL economy data. Irreversible!',

    async execute(bot, m, args) {
        if (!_isOwner(m.sender, bot))
            return await m.reply(`❌ Owner only.`);

        const confirm = (args[0] || '').toLowerCase();
        if (confirm !== 'confirm')
            return await m.reply(`⚠️ *DANGER!* This wipes ALL economy data.\n\nType: *.reseteconomy confirm* to proceed.`);

        fs.ensureDirSync('./database');
        fs.writeFileSync('./database/economy.json', '{}');
        try { fs.writeFileSync('./database/blackjack_sessions.json', '{}'); } catch {}
        await m.reply(`🗑️ *ECONOMY RESET COMPLETE!*\nAll economy data has been wiped.`);
    }
};

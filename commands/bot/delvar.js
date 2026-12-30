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

const fs = require('fs-extra');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'delvar',
    aliases: ['removevar', 'unsetvar'],
    category: 'bot',
    reactions: { start: '🤯' },
    description: 'Delete a stored variable. Usage: .delvar KEY',

    async execute(bot, m, args) {
        const key = args[0]?.trim();
        if (!key) return await m.reply(`Usage: ${bot.prefix}delvar KEY\nSee all variables: ${bot.prefix}listvar`);

        const dbPath = './database/variables.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch {}

        if (!Object.prototype.hasOwnProperty.call(db, key)) {
            return await m.reply(`Variable "${key}" not found.`);
        }

        delete db[key];
        fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
        if (key.toUpperCase() === 'TIME_ZONE') {
            const tz = require('../../lib/timezone');
            tz.set(tz.normalize(process.env.TIME_ZONE) || tz.DEFAULT_TZ);
        }
        await m.reply(`Variable "${key}" deleted.`);
    }
};

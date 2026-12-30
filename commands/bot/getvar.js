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
    name: 'getvar',
    category: 'bot',
    reactions: { start: '😤' },
    description: 'Get a variable value from the database',

    async execute(bot, m, args) {
        if (args.length < 1) return await m.reply(`Usage: ${bot.prefix}getvar <key>\nExample: ${bot.prefix}getvar PREFIX`);
        const key    = args[0];
        const dbPath = './database/variables.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch {}
        if (db[key] !== undefined)         return await m.reply(`${key} = ${db[key]}`);
        if (bot.config[key] !== undefined) return await m.reply(`${key} = ${bot.config[key]} (from config)`);
        return await m.reply(`Variable ${key} not found.`);
    }
};

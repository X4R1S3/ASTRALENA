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
    name: 'listvar',
    aliases: ['vars', 'allvar'],
    category: 'bot',
    reactions: { start: '🤬' },
    description: 'List all variables in the database',

    async execute(bot, m, args) {
        const dbPath = './database/variables.json';
        let db = {};
        try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch {}
        const vars = Object.entries(db);
        if (vars.length === 0) return await m.reply('No custom variables set.');
        let text = 'All variables:\n';
        vars.forEach(([key, value], i) => { text += `${i+1}. ${key} = ${value}\n`; });
        text += `\nTotal: ${vars.length}`;
        await m.reply(text);
    }
};

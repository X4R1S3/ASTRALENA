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

const fs = require('fs');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');
const MENU_IMAGE = path.join(PROJECT_ROOT, 'assets', 'menu.png');
const VARIABLES_DB = path.join(PROJECT_ROOT, 'database', 'variables.json');

const readVars = () => {
    try { return JSON.parse(fs.readFileSync(VARIABLES_DB, 'utf8')); } catch { return {}; }
};

module.exports = {
    name: 'setmenuimage',
    aliases: ['smi'],
    category: 'owner',
    reactions: { start: '🙃' },
    description: 'Set the menu image by replying to an image',
    ownerOnly: true,

    async execute(bot, m) {
        const quoted = m.quoted;
        if (quoted?.mtype !== 'imageMessage' || typeof quoted.download !== 'function') {
            return m.reply(`Reply to an image with ${bot.prefix}setmenuimage.`);
        }

        try {
            const image = await quoted.download();
            if (!image?.length) return m.reply('Could not download that image. Please try again.');

            fs.mkdirSync(path.dirname(MENU_IMAGE), { recursive: true });
            fs.writeFileSync(MENU_IMAGE, image);

            const vars = readVars();
            delete vars.MENU_IMAGE;
            fs.mkdirSync(path.dirname(VARIABLES_DB), { recursive: true });
            fs.writeFileSync(VARIABLES_DB, JSON.stringify(vars, null, 2));
            if (bot.config) bot.config.MENU_IMAGE = '';

            return m.reply('Menu image updated.');
        } catch (error) {
            return m.reply(`Could not set the menu image: ${error.message}`);
        }
    },
};
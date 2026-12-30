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

const { loadDB, getUser, SHOP_ITEMS, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'inventory',
    aliases: ['inv', 'items', 'bag'],
    category: 'economy',
    reactions: { start: '🐪' },
    description: 'View your inventory',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const inv = user.inventory || {};
        const items = Object.entries(inv).filter(([k]) => !k.startsWith('_') && SHOP_ITEMS[k]);

        if (!items.length) {
            return await m.reply(`🎒 *YOUR INVENTORY*\n─────────────\nYour bag is empty!\nUse *.shop* to buy items.`);
        }

        const rows = items.map(([id, qty]) => {
            const item = SHOP_ITEMS[id];
            return `🔹 *${item.name}* x${qty}\n    ${item.desc}`;
        }).join('\n\n');

        await m.reply(`🎒 *YOUR INVENTORY*\n─────────────\n${rows}\n─────────────\nUse *.use <item>* to use an item.`);
    }
};

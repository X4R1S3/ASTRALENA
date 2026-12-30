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

const { loadDB, saveDB, getUser, addItem, SHOP_ITEMS, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'buy',
    category: 'economy',
    reactions: { start: '🐞' },
    description: 'Buy an item from the shop. Usage: .buy <item_id>',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const itemId = (args[0] || '').toLowerCase();
        const item = SHOP_ITEMS[itemId];

        if (!itemId || !item) {
            const ids = Object.keys(SHOP_ITEMS).join(', ');
            return await m.reply(`❌ Unknown item.\nAvailable items: *${ids}*\nUse *.shop* to see details.`);
        }

        if (user.wallet < item.price) {
            return await m.reply(`❌ Not enough coins!\nYou need *${fmt(item.price)}* ${CURRENCY} but only have *${fmt(user.wallet)}* ${CURRENCY}.`);
        }

        user.wallet -= item.price;
        user.stats.spent = (user.stats.spent || 0) + item.price;
        addItem(user, itemId);
        saveDB(db);

        await m.reply(`✅ *PURCHASE SUCCESSFUL!*\n─────────────\nBought: *${item.name}*\nCost: -*${fmt(item.price)}* ${CURRENCY}\n💼 Balance: *${fmt(user.wallet)}* ${CURRENCY}\n\n${item.desc}`);
    }
};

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

const { loadDB, saveDB, getUser, removeItem, hasItem, SHOP_ITEMS, fmt, CURRENCY } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'sell',
    category: 'economy',
    reactions: { start: '🌞' },
    description: 'Sell an item back for 50% of its price. Usage: .sell <item_id>',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const itemId = (args[0] || '').toLowerCase();
        const item = SHOP_ITEMS[itemId];

        if (!itemId || !item) return await m.reply(`❌ Unknown item. Use *.shop* to see available items.`);
        if (!hasItem(user, itemId)) return await m.reply(`❌ You don't have a *${item.name}* in your inventory.`);

        const refund = Math.floor(item.price * 0.5);
        removeItem(user, itemId);
        user.wallet += refund;
        user.stats.earned = (user.stats.earned || 0) + refund;
        saveDB(db);

        await m.reply(`💸 *ITEM SOLD!*\n─────────────\nSold: *${item.name}*\nRefund: +*${fmt(refund)}* ${CURRENCY} (50% back)\n💼 Balance: *${fmt(user.wallet)}* ${CURRENCY}`);
    }
};

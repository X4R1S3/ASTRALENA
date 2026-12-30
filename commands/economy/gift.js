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

const { getTarget } = require('../../lib/getTarget');
const { loadDB, saveDB, getUser, hasItem, removeItem, addItem, SHOP_ITEMS } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'gift',
    category: 'economy',
    reactions: { start: '🦒' },
    description: 'Gift an item to someone. Usage: .gift @user <item_id>',

    async execute(bot, m, args) {
        const db = loadDB();
        const user = getUser(db, m.sender);

        const targetJid = getTarget(m);
        const itemId    = (args[1] || args[0] || '').toLowerCase();
        const item      = SHOP_ITEMS[itemId];

        if (!targetJid) return await m.reply(`Usage: *.gift @user <item_id>*\nExample: .gift @john shield`);
        if (targetJid === m.sender) return await m.reply(`❌ You can't gift yourself!`);
        if (!item) return await m.reply(`❌ Unknown item. Use *.shop* to see available items.`);
        if (!hasItem(user, itemId)) return await m.reply(`❌ You don't have a *${item.name}* to gift.`);

        const target = getUser(db, targetJid);
        removeItem(user, itemId);
        addItem(target, itemId);
        saveDB(db);

        await m.reply(`🎁 *GIFT SENT!*\n─────────────\nYou gifted *${item.name}* to @${targetJid.split('@')[0]}!`);
    }
};

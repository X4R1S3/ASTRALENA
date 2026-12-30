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

const { SHOP_ITEMS, CURRENCY, fmt } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'shop',
    aliases: ['store'],
    category: 'economy',
    reactions: { start: '💧' },
    description: 'View the item shop',

    async execute(bot, m, args) {
        const rows = Object.entries(SHOP_ITEMS).map(([id, item]) =>
            `🔹 *${item.name}* — *${fmt(item.price)}* ${CURRENCY}\n    ID: \`${id}\`\n    ${item.desc}`
        ).join('\n\n');

        await m.reply(
`🏪 *ASTRALENA ITEM SHOP*

${rows}

Buy with: *.buy <item_id>*
Example: *.buy shield*`);
    }
};

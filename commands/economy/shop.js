const { SHOP_ITEMS, CURRENCY, fmt } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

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

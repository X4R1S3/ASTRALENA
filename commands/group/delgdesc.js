const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
module.exports = {
    name: 'delgdesc',
    aliases: ['deletedescription'],
    category: 'group',
    reactions: { start: '⚡' },
    description: 'Clear the group description.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            await bot.sock.groupUpdateDescription(m.chat, '');
            await m.reply('Group description cleared.');
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};

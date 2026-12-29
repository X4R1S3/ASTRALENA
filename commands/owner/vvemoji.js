const { getEmoji, setEmoji } = require('../../lib/vvReact');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'vvemoji',
    aliases: ['vvreact', 'setvv'],
    category: 'owner',
    ownerOnly: true,
    description: 'Set the emoji that sends a view-once to your DM when you react with it',

    async execute(bot, m, args) {
        const value = (args[0] || '').trim();
        const prefix = bot.prefix || '.';
        if (!value) {
            return m.reply(`VV react emoji: ${getEmoji() || 'off'}\n${prefix}vvemoji 👀\n${prefix}vvemoji off`);
        }
        if (value.toLowerCase() === 'off') {
            setEmoji('');
            return m.reply('VV react is off.');
        }
        if (!/\p{Extended_Pictographic}/u.test(value)) return m.reply('Send one emoji.');
        setEmoji(value);
        return m.reply(`React to a view-once with ${value} and it comes to your DM.`);
    },
};

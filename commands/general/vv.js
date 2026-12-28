const vo = require('../../lib/viewOnce');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'vv',
    aliases: ['viewonce', 'reveal'],
    category: 'general',
    reactions: { start: '🍇' },
    description: 'Decrypt a view-once message and send it in this chat',

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix;
        const found = vo.findQuoted(m);
        if (found.error === 'no-quote') {
            return await m.reply(vo.note('VV - VIEW ONCE',
                `Reply to a view-once with ${prefix}vv`,
                'to unlock it here.',
                `Use ${prefix}vvp to get it in your DM.`));
        }
        if (found.error) return await m.reply(vo.note('VV', '✘ That is not a view-once media message.'));

        try {
            const buf = await vo.download(found);
            await vo.sendUnlocked(bot, m.chat, found, buf, vo.CAPTION_VV, { quoted: m._raw || m });
        } catch (err) {
            console.error('vv error:', err);
            await m.reply(vo.errorBox('VV', err));
        }
    }
};

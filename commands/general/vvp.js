const vo = require('../../lib/viewOnce');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'vvp',
    aliases: ['viewoncedm', 'revealdm'],
    category: 'general',
    reactions: { start: '🍓' },
    description: 'Decrypt a view-once message and send it to the owner DM',

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix;
        const found = vo.findQuoted(m);
        if (found.error === 'no-quote') {
            return await m.reply(vo.note('VVP - VIEW ONCE TO DM',
                `Reply to a view-once with ${prefix}vvp`,
                'to receive it privately in your DM.'));
        }
        if (found.error) return await m.reply(vo.note('VVP', '✘ That is not a view-once media message.'));

        const dm = vo.ownerJid(bot);
        if (!dm) return await m.reply(vo.note('VVP', '✘ Owner number is not configured.'));

        try {
            const buf = await vo.download(found);
            await vo.sendUnlocked(bot, dm, found, buf, vo.CAPTION_VV);
            await m.reply(vo.note('VVP', '✓ Sent to your DM.'));
        } catch (err) {
            console.error('vvp error:', err);
            await m.reply(vo.errorBox('VVP', err));
        }
    }
};

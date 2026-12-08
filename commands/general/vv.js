const vo = require('../../lib/viewOnce');

module.exports = {
    name: 'vv',
    aliases: ['viewonce', 'reveal'],
    category: 'general',
    reactions: { start: '🍇' },
    description: 'Decrypt a view-once message and send it in this chat',

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix;
        const ctx = m.contextInfo || m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
        if (!ctx?.quotedMessage) {
            return await m.reply(vo.note('VV - VIEW ONCE',
                `Reply to a view-once with ${prefix}vv`,
                'to unlock it here.',
                `Use ${prefix}vvp to get it in your DM.`));
        }

        try {
            const r = await vo.unlockQuoted(bot, m);
            if (r.error) return await m.reply(vo.errorBox(r));
            const quoted = { quoted: m._raw || m };

            if (r.text) return await bot.sendMessage(m.chat, { text: r.text }, quoted);

            const caption = vo.note('ASTRALENA AI', '✓ View-once unlocked.');
            const payload = vo.buildMediaPayload(r.type, r.buffer, r.media, caption);
            if (!payload) return await m.reply(vo.note('VV', '✘ Unsupported type.'));
            await bot.sendMessage(m.chat, payload, quoted);
        } catch (err) {
            console.error('vv error:', err);
            await m.reply(vo.note('VV', '✘ Error unlocking view-once.', `Reason: ${String(err.message || err).slice(0, 200)}`));
        }
    }
};

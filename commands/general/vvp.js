const vo = require('../../lib/viewOnce');

module.exports = {
    name: 'vvp',
    aliases: ['viewoncedm', 'revealdm'],
    category: 'general',
    reactions: { start: '🍓' },
    description: 'Decrypt a view-once message and send it to the owner DM',

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix;
        const ctx = m.contextInfo || m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
        if (!ctx?.quotedMessage) {
            return await m.reply(vo.note('VVP - VIEW ONCE TO DM',
                `Reply to a view-once with ${prefix}vvp`,
                'to receive it privately in your DM.'));
        }

        try {
            const dm = vo.ownerJid(bot);
            if (!dm) return await m.reply(vo.note('VVP', '✘ Owner number is not configured.'));

            const r = await vo.unlockQuoted(bot, m);
            if (r.error) return await m.reply(vo.errorBox(r));

            if (r.text) {
                await bot.sendMessage(dm, { text: r.text });
            } else {
                const caption = vo.note('ASTRALENA AI', '✓ View-once saved privately.');
                const payload = vo.buildMediaPayload(r.type, r.buffer, r.media, caption);
                if (!payload) return await m.reply(vo.note('VVP', '✘ Unsupported type.'));
                await bot.sendMessage(dm, payload);
            }
            await m.reply(vo.note('VVP', '✓ Sent to your DM.'));
        } catch (err) {
            console.error('vvp error:', err);
            await m.reply(vo.note('VVP', '✘ Failed.', `Reason: ${String(err.message || err).slice(0, 200)}`));
        }
    }
};

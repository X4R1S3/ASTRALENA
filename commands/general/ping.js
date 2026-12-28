module.exports = {
    name: 'ping',
    alias: ['speed', 'latency', 'test'],
    desc: 'Check bot response speed',
    category: 'Bot',
    reactions: { start: '📡' },

    execute: async (sock, m, { reply }) => {
        // Astralena's loader passes a context proxy as `sock` (see
        // lib/messageHandler.js _commandContext). sendInteractiveContactCard
        // is forwarded there explicitly, but resolve defensively so this
        // command still renders even if the proxy list ever changes.
        const socket = sock?.sock || sock;
        const sendCard = typeof socket?.sendInteractiveContactCard === 'function'
            ? socket.sendInteractiveContactCard.bind(socket)
            : null;

        const start = Date.now();

        // Measure one real round-trip through WhatsApp first, so the number
        // on the card is the bot's actual response speed — then send the
        // card once with only the ping on it (no status line, no edit).
        let sent = null;
        try {
            sent = await reply('_◌ Pinging..._');
        } catch {}
        const ms = Date.now() - start;

        const text = [
            '```',
            `◢ SPEED    ${ms} ms`,
            '```',
        ].join('\n');

        const title = 'ASTRALENA // PING';
        const footer = 'ASTRALENA';

        if (!sendCard) {
            if (sent?.key) {
                await sock.sendMessage(m.chat, { edit: sent.key, text });
            } else {
                await reply(text);
            }
            return;
        }

        try {
            await sendCard(m.chat, {
                title,
                body: text,
                footer,
                buttonName: 'inapp_signup',
                buttonParams: { command: 'ping', status: 'completed' },
            }, { quoted: m._raw || m });
        } catch (err) {
            // Card not available or refused: edit the pinging message to
            // the same panel as text, like before.
            console.error('[PING CARD]', err.message);
            if (sent?.key) {
                await sock.sendMessage(m.chat, { edit: sent.key, text });
            } else {
                await reply(text);
            }
        }
    },
};

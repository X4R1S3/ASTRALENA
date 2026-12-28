const { CAPTION } = require('../../lib/captionEngine');
const { measureSocketLatency } = require('../../lib/socketLatency');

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

        const latency = await measureSocketLatency(socket?.ws);
        const speed = latency == null
            ? 'N/A'
            : `${latency < 1 ? '<1' : Math.round(latency)} ms`;

        const text = [
            '```',
            `◢ SPEED    ${speed}`,
            '```',
        ].join('\n');

        const title = 'ASTRALENA  PING';
        const footer = CAPTION;
        // Send only the final result. Do not emit a preliminary "Pinging..."
        // message that would create a second chat bubble.
        if (sendCard) {
            try {
                await sendCard(m.chat, {
                    title,
                    body: text,
                    footer,
                    buttonName: 'inapp_signup',
                    buttonParams: { command: 'ping', status: 'completed' },
                }, { quoted: m._raw || m });
                return;
            } catch (err) {
                console.error('[PING CARD]', err.message);
                // Fall through to a single plain-text result.
            }
        }

        await reply(`${text}\n\n${footer}`);
    },
};

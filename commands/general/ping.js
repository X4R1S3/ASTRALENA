const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'ping',
    alias: ['speed', 'latency', 'test'],
    desc: 'Check bot response speed',
    category: 'Bot',
    reactions: { start: '📡' },

    execute: async (sock, m, { reply }) => {
        const socket = sock?.sock || sock;
        const sendCard = typeof socket?.sendInteractiveContactCard === 'function'
            ? socket.sendInteractiveContactCard.bind(socket)
            : null;

        const startedAt = Date.now();
        const rawTimestamp = m.messageTimestamp ?? m._raw?.messageTimestamp;
        const timestampSeconds = typeof rawTimestamp?.toNumber === 'function'
            ? rawTimestamp.toNumber()
            : Number(rawTimestamp);
        const receivedAt = Number.isFinite(timestampSeconds) && timestampSeconds > 0
            ? timestampSeconds * 1000
            : startedAt;
        const ms = Math.max(0, Date.now() - receivedAt);

        const text = [
            '*ASTRALENA PING*',
            '```',
            `◢ SPEED    ${ms} ms`,
            '```',
        ].join('\n');

        const title = 'ASTRALENA PING';
        if (sendCard) {
            try {
                await sendCard(m.chat, {
                    title,
                    body: text,
                    footer: CAPTION,
                    buttonName: 'inapp_signup',
                    buttonParams: { command: 'ping', status: 'completed' },
                }, { quoted: m._raw || m });
                return;
            } catch (err) {
                console.error('[PING CARD]', err.message);
            }
        }

        return reply(`*${title}*\n${text.slice(text.indexOf('```'))}\n${CAPTION}`);
    },
};

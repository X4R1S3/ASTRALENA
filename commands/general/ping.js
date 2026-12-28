const { withCaption } = require('../../lib/captionEngine');

module.exports = {
    name: 'ping',
    alias: ['speed', 'latency', 'test'],
    desc: 'Check bot response speed',
    category: 'Bot',
    reactions: { start: '📡' },

    execute: async (_sock, m, { reply }) => {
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
            '*ASTRALENA // PING*',
            '```',
            `◢ SPEED    ${ms} ms`,
            '◢ STATUS   ● ONLINE',
            '```',
        ].join('\n');

        return reply(withCaption(text));
    },
};

const tz = require('../../lib/timezone');
const { CAPTION } = require('../../lib/captionEngine');

const pad = (n) => String(n).padStart(2, '0');

// 10-segment bar showing progress through the current 24 hours of uptime.
const bar = (seconds) => {
    const filled = Math.floor((seconds % 86400) / 8640);
    return '▰'.repeat(filled) + '▱'.repeat(10 - filled);
};

const format = (date, options) =>
    new Intl.DateTimeFormat('en-US', { timeZone: tz.get(), ...options }).format(date);

const clock = (date) => format(date, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
const day = (date) => format(date, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

module.exports = {
    name: 'uptime',
    alias: ['up'],
    desc: 'Show bot uptime and your local time',
    category: 'Bot',
    reactions: { start: '📡', success: '🛰️' },

    execute: async (sock, m, { reply }) => {
        // Astralena's loader passes a context proxy as `sock` (see
        // lib/messageHandler.js _commandContext). sendInteractiveContactCard
        // is forwarded there explicitly, but resolve defensively so this
        // command still renders even if the proxy list ever changes.
        const socket = sock?.sock || sock;
        const sendCard = typeof socket?.sendInteractiveContactCard === 'function'
            ? socket.sendInteractiveContactCard.bind(socket)
            : null;

        // Read the clocks once, so every value on the card matches.
        const total = Math.floor(process.uptime());
        const now = new Date();
        const booted = new Date(now.getTime() - total * 1000);

        const days = Math.floor(total / 86400);
        const hours = Math.floor((total % 86400) / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const seconds = total % 60;

        const body = [
            '```',
            '◢ CORE RUNTIME',
            `  ${pad(days)}d : ${pad(hours)}h : ${pad(minutes)}m : ${pad(seconds)}s`,
            `  ${bar(total)}`,
            '',
            '◢ LOCAL TIME',
            `  ${clock(now)}`,
            `  ${day(now)}`,
            '',
            '◢ LAST BOOT',
            `  ${clock(booted)}`,
            `  ${day(booted)}`,
            '',
            '◢ STATUS   ● ONLINE',
            '```',
            `_⌖ ${tz.label()}_`,
        ].join('\n');

        const title = 'ASTRALENA  UPTIME';
        const footer = CAPTION;

        if (!sendCard) {
            await reply(`*${title}*\n${body}\n${footer}`);
            return;
        }

        try {
            await sendCard(m.chat, {
                title,
                body,
                footer,
                buttonName: 'inapp_signup',
                buttonParams: { command: 'uptime', status: 'completed' },
            }, { quoted: m._raw || m });
        } catch (err) {
            // Card not available or refused: send the same panel as text.
            console.error('[UPTIME CARD]', err.message);
            await reply(`*${title}*\n${body}\n${footer}`);
        }
    },
};

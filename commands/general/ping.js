const { CAPTION } = require('../../lib/captionEngine');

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

        // One message only: send "Pinging...", measure the round-trip, then
        // EDIT that same message into the final card — never a second send.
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

        const title = 'ASTRALENA  PING';
        const footer = CAPTION;
        const editKey = sent?.key;

        // Edit the pinging message into the interactive card in place.
        // Baileys carries the card content inside the type-14 edit
        // (protocolMessage.editedMessage), so the single message renders
        // as the card instead of plain text.
        if (sendCard && editKey) {
            try {
                await sendCard(m.chat, {
                    title,
                    body: text,
                    footer,
                    buttonName: 'inapp_signup',
                    buttonParams: { command: 'ping', status: 'completed' },
                    edit: editKey,
                }, { quoted: m._raw || m });
                return;
            } catch (err) {
                console.error('[PING CARD EDIT]', err.message);
                // Fall through to the text edit below.
            }
        }

        // Fallbacks still edit the same message — never send a second one
        // when we have a key to edit.
        if (editKey) {
            await sock.sendMessage(m.chat, { edit: editKey, text: `${text}\n\n${footer}` });
        } else {
            await reply(text);
        }
    },
};

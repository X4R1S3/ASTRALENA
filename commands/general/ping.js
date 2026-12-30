/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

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

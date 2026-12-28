/**
 * Measure a WhatsApp server round trip using Baileys' IQ query primitive.
 * Returns milliseconds, or null when this socket cannot issue or complete
 * the ping query within the timeout.
 */
async function measureSocketLatency(socket, timeoutMs = 5000) {
    if (!socket || typeof socket.query !== 'function') return null;

    const started = process.hrtime.bigint();
    let timeout;
    const timedOut = Symbol('latency-timeout');

    try {
        const response = await Promise.race([
            socket.query({
                tag: 'iq',
                attrs: { to: 's.whatsapp.net', type: 'get', xmlns: 'w:p' },
                content: [{ tag: 'ping', attrs: {} }],
            }),
            new Promise(resolve => {
                timeout = setTimeout(() => resolve(timedOut), timeoutMs);
            }),
        ]);
        if (response === timedOut) return null;
        return Number(process.hrtime.bigint() - started) / 1e6;
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { measureSocketLatency };

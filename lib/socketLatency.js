const crypto = require('crypto');

/**
 * Measure a WebSocket control-frame round trip. Returns milliseconds, or null
 * when the active transport cannot ping/pong or does not answer in time.
 */
function measureSocketLatency(socket, timeoutMs = 1500) {
    const transport = socket?.socket || socket;
    if (!transport || typeof transport.ping !== 'function' || typeof transport.on !== 'function') {
        return Promise.resolve(null);
    }

    const token = crypto.randomBytes(8);
    const started = process.hrtime.bigint();

    return new Promise((resolve) => {
        let done = false;
        const finish = (value) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            transport.removeListener?.('pong', onPong);
            resolve(value);
        };
        const onPong = (data) => {
            const received = Buffer.isBuffer(data) ? data : Buffer.from(data || []);
            if (received.equals(token)) {
                finish(Number(process.hrtime.bigint() - started) / 1e6);
            }
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        timer.unref?.();
        transport.on('pong', onPong);

        try {
            transport.ping(token, (error) => {
                if (error) finish(null);
            });
        } catch {
            finish(null);
        }
    });
}

module.exports = { measureSocketLatency };

const test = require('node:test');
const assert = require('node:assert/strict');
const ping = require('../commands/general/ping');
const { CAPTION } = require('../lib/captionEngine');

function setup() {
    const replies = [];
    const sock = {
        sendMessage: async () => {
            throw new Error('ping must not edit or send through the socket');
        },
    };
    const m = {
        chat: 'chat-1',
        messageTimestamp: Math.floor((Date.now() - 2500) / 1000),
    };
    const reply = async text => {
        replies.push(text);
        return { key: { id: 'sent-once' } };
    };
    return { replies, sock, m, reply };
}

test('ping sends one captioned result directly, without a preliminary message or edit', async () => {
    const h = setup();
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.equal(h.replies.length, 1);
    assert.match(h.replies[0], /\*ASTRALENA PING\*/);
    assert.match(h.replies[0], /◢ SPEED\s+\d+ ms/);
    assert.doesNotMatch(h.replies[0], /\/\/|STATUS|ONLINE/);
    assert.ok(h.replies[0].endsWith(CAPTION));
    assert.doesNotMatch(h.replies[0], /Pinging/i);
});

test('ping falls back to handler time if the incoming timestamp is absent', async () => {
    const h = setup();
    delete h.m.messageTimestamp;
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.equal(h.replies.length, 1);
    assert.match(h.replies[0], /◢ SPEED\s+\d+ ms/);
    assert.ok(h.replies[0].endsWith(CAPTION));
});

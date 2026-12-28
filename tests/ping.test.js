const test = require('node:test');
const assert = require('node:assert/strict');
const ping = require('../commands/general/ping');
const { CAPTION } = require('../lib/captionEngine');

function setup({ card = true } = {}) {
    const sent = [];
    const cardSends = [];
    const socket = {
        sendMessage: async (chat, content) => {
            sent.push({ chat, content });
            return { key: { id: 'result' } };
        },
    };
    if (card) {
        socket.sendInteractiveContactCard = async (chat, content, options) => {
            cardSends.push({ chat, content, options });
        };
    }
    const sock = { sock: socket, sendMessage: socket.sendMessage.bind(socket) };
    const m = { chat: 'chat-1', key: { id: 'quoted' } };
    const replies = [];
    const reply = async (text) => {
        replies.push(text);
        return { key: { id: 'result' } };
    };
    return { sent, cardSends, sock, m, replies, reply };
}

test('ping sends one final captioned contact card without an edit or preliminary message', async () => {
    const h = setup();
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.deepEqual(h.replies, []);
    assert.equal(h.sent.length, 0);
    assert.equal(h.cardSends.length, 1);
    assert.equal(h.cardSends[0].content.footer, CAPTION);
    assert.equal(Object.hasOwn(h.cardSends[0].content, 'edit'), false);
    assert.match(h.cardSends[0].content.body, /SPEED\s+\d+ ms/);
});

test('ping sends one plain-text result with the caption when cards are unavailable', async () => {
    const h = setup({ card: false });
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.equal(h.replies.length, 1);
    assert.match(h.replies[0], /SPEED\s+\d+ ms/);
    assert.ok(h.replies[0].endsWith(CAPTION));
    assert.equal(h.replies.some(text => /Pinging/i.test(text)), false);
    assert.equal(h.cardSends.length, 0);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const ping = require('../commands/general/ping');
const { CAPTION } = require('../lib/captionEngine');

function setup({ card = true } = {}) {
    const sent = [];
    const edits = [];
    const socket = {
        sendMessage: async (chat, content) => {
            edits.push({ chat, content });
            return { key: { id: 'initial' } };
        },
    };
    if (card) {
        socket.sendInteractiveContactCard = async (chat, content, options) => {
            edits.push({ chat, content, options, kind: 'card' });
        };
    }
    const sock = { sock: socket, sendMessage: socket.sendMessage.bind(socket) };
    const m = { chat: 'chat-1', key: { id: 'quoted' } };
    const reply = async (text) => {
        sent.push(text);
        return { key: { id: 'initial' } };
    };
    return { sent, edits, sock, m, reply };
}

test('ping edits its initial message into a captioned contact card', async () => {
    const h = setup();
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.deepEqual(h.sent, ['_◌ Pinging..._']);
    assert.equal(h.edits.length, 1);
    assert.equal(h.edits[0].kind, 'card');
    assert.equal(h.edits[0].content.edit.id, 'initial');
    assert.equal(h.edits[0].content.footer, CAPTION);
});

test('ping text fallback edits the initial message and includes the caption', async () => {
    const h = setup({ card: false });
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.deepEqual(h.sent, ['_◌ Pinging..._']);
    assert.equal(h.edits.length, 1);
    assert.equal(h.edits[0].content.edit.id, 'initial');
    assert.ok(h.edits[0].content.text.endsWith(CAPTION));
});

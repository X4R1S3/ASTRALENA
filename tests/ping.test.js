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

const test = require('node:test');
const assert = require('node:assert/strict');
const ping = require('../commands/general/ping');
const { CAPTION } = require('../lib/captionEngine');

function setup({ card = true } = {}) {
    const replies = [];
    const cards = [];
    const socket = {
        sendMessage: async () => {
            throw new Error('ping must not edit or send a second socket message');
        },
    };
    if (card) {
        socket.sendInteractiveContactCard = async (chat, content, options) => {
            cards.push({ chat, content, options });
        };
    }
    const sock = { sock: socket };
    const m = {
        chat: 'chat-1',
        messageTimestamp: Math.floor((Date.now() - 2500) / 1000),
        _raw: { key: { id: 'incoming' } },
    };
    const reply = async text => {
        replies.push(text);
        return { key: { id: 'sent-once' } };
    };
    return { replies, cards, sock, m, reply };
}

test('ping renders one interactive contact card without a preliminary message or edit', async () => {
    const h = setup();
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.equal(h.replies.length, 0);
    assert.equal(h.cards.length, 1);
    assert.equal(h.cards[0].content.title, 'ASTRALENA PING');
    assert.match(h.cards[0].content.body, /◢ SPEED\s+\d+ ms/);
    assert.doesNotMatch(h.cards[0].content.body, /\/\/|STATUS|ONLINE|Pinging/i);
    assert.equal(h.cards[0].content.footer, CAPTION);
    assert.equal(Object.hasOwn(h.cards[0].content, 'edit'), false);
});

test('ping sends one captioned text result if the interactive card sender is unavailable', async () => {
    const h = setup({ card: false });
    await ping.execute(h.sock, h.m, { reply: h.reply });

    assert.equal(h.replies.length, 1);
    assert.match(h.replies[0], /\*ASTRALENA PING\*/);
    assert.match(h.replies[0], /◢ SPEED\s+\d+ ms/);
    assert.ok(h.replies[0].endsWith(CAPTION));
    assert.equal(h.cards.length, 0);
});

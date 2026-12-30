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


const assert = require('assert');
const path = require('path');
const os = require('os');
const fs = require('fs');

const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astralena-conn-test-'));
process.chdir(testRoot);
process.env.ASTRALENA_PROJECT_ROOT = testRoot;
fs.mkdirSync(path.join(testRoot, 'database'), { recursive: true });
fs.mkdirSync(path.join(testRoot, 'session'), { recursive: true });
fs.writeFileSync(path.join(testRoot, 'config.json'), JSON.stringify({ owner: { number: '10000000000' } }));

const projectRoot = path.resolve(__dirname, '..');

function makeFakeSocket({ queryImpl } = {}) {
  const listeners = {};
  let ended = false;
  const sock = {
    user: { id: '10000000000@s.whatsapp.net' },
    ev: {
      on(event, handler) {
        (listeners[event] = listeners[event] || []).push(handler);
      },
      removeAllListeners() {
        for (const k of Object.keys(listeners)) delete listeners[k];
      },
      _emit(event, payload) {
        for (const h of listeners[event] || []) h(payload);
      },
      _listenerCount(event) {
        return (listeners[event] || []).length;
      },
    },
    end() {
      ended = true;
    },
    isEnded: () => ended,
    query: queryImpl || (async () => ({ tag: 'iq' })),
    sendPresenceUpdate: async () => {},
    sendMessage: async () => {},
  };
  return sock;
}

const baileysShim = require(path.join(projectRoot, 'lib', 'baileys.js'));
let socketQueue = [];
Object.assign(baileysShim, {
  makeWASocket: () => {
    const next = socketQueue.shift();
    if (!next) throw new Error('test error: no fake socket queued');
    return next;
  },
  useMultiFileAuthState: async () => ({
    state: { creds: { me: { id: '10000000000@s.whatsapp.net' } } },
    saveCreds: async () => {},
  }),
  DisconnectReason: { loggedOut: 401, restartRequired: 515 },
  fetchLatestBaileysVersion: async () => ({ version: [2, 3000, 0], isLatest: true }),
  proto: { Message: { fromObject: (o) => o } },
  getContentType: (m) => Object.keys(m || {})[0],
  Browsers: { ubuntu: (name) => ['Ubuntu', name, '1.0.0'] },
});

const connection = require(path.join(projectRoot, 'lib', 'connection.js'));

function makeBot() {
  return {
    config: { owner: { number: '10000000000' }, sessionId: '' },
    sendStartupMessage: async () => {},
    handleGroupUpdate: async () => {},
    _cacheMessage: () => {},
    _handleAntiDelete: async () => {},
    _handleAntiEdit: async () => {},
  };
}

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`  ok - ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL - ${name}`);
    console.error(`    ${err.stack || err}`);
    failed++;
  }
}

async function waitUntil(fn, timeoutMs = 2000, stepMs = 10) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  return false;
}

(async () => {
  console.log('lib/connection.js focused tests\n');

  await test('startConnection() only runs one bootstrap at a time', async () => {
    const bot = makeBot();
    const sockA = makeFakeSocket();
    const sockB = makeFakeSocket();
    socketQueue = [sockA, sockB];

    const p1 = connection.startConnection(bot);
    const p2 = connection.startConnection(bot);
    await Promise.all([p1, p2]);

    assert.strictEqual(socketQueue.length, 1, 'second concurrent call should not have consumed a socket');
    assert.strictEqual(bot.sock, sockA, 'bot.sock should be the socket from the first (only) bootstrap');
  });

  await test('watchdog forces a reconnect when probes fail and no live event has arrived', async () => {
    const bot = makeBot();
    let queryCalls = 0;
    const staleSocket = makeFakeSocket({
      queryImpl: async () => {
        queryCalls++;
        throw new Error('simulated: no response from WhatsApp servers');
      },
    });
    const freshSocket = makeFakeSocket();
    socketQueue = [staleSocket, freshSocket];

    await connection.startConnection(bot);
    assert.strictEqual(bot.sock, staleSocket);

    staleSocket.ev._emit('connection.update', { connection: 'open' });
    bot._lastLiveEventAt = Date.now() - 10 * 60 * 1000;

    assert.ok(bot._connectionWatchdog, 'watchdog interval should be armed after connection open');
    assert.strictEqual(typeof bot._connectionWatchdogCallback, 'function');

    const realSetTimeout = global.setTimeout;
    let observedReconnectDelay = null;
    global.setTimeout = (fn, ms, ...args) => {
      if (typeof ms === 'number' && ms >= 9000 && ms <= 11000) {
        observedReconnectDelay = ms;
        return realSetTimeout(fn, 0, ...args);
      }
      return realSetTimeout(fn, ms, ...args);
    };
    try {
      await bot._connectionWatchdogCallback();
      assert.strictEqual(bot.sock, staleSocket, 'a single failed probe must not yet trigger a reconnect');
      await bot._connectionWatchdogCallback();

      const reconnected = await waitUntil(() => bot.sock === freshSocket, 2000);
      assert.ok(reconnected, 'two consecutive failed probes with a stale last-event time must force a reconnect');
      assert.ok(
        observedReconnectDelay !== null && observedReconnectDelay >= 10000,
        `watchdog-forced reconnect must honor the 10s minimum delay (observed: ${observedReconnectDelay}ms)`,
      );
    } finally {
      global.setTimeout = realSetTimeout;
    }
    assert.ok(queryCalls >= 2, 'the real round-trip query probe must actually have been invoked');
    assert.ok(staleSocket.isEnded(), 'the stale socket must be force-closed');
  });

  await test('reconnecting removes the old socket\'s listeners and clears its timers', async () => {
    const bot = makeBot();
    const sock1 = makeFakeSocket();
    const sock2 = makeFakeSocket();
    socketQueue = [sock1, sock2];

    await connection.startConnection(bot);
    assert.strictEqual(bot.sock, sock1);
    sock1.ev._emit('connection.update', { connection: 'open' });
    assert.ok(sock1.ev._listenerCount('messages.upsert') > 0, 'first socket should have listeners registered');
    assert.ok(bot._connectionWatchdog, 'watchdog interval should be set after open');
    assert.ok(bot._connGeneration >= 1, 'a connection generation token should be assigned');

    const oldWatchdog = bot._connectionWatchdog;
    const oldGeneration = bot._connGeneration;

    await connection.startConnection(bot);
    assert.strictEqual(bot.sock, sock2, 'bot.sock should now point at the new socket');
    assert.strictEqual(sock1.ev._listenerCount('messages.upsert'), 0, 'old socket listeners must be removed');
    assert.ok(sock1.isEnded(), 'old socket must be ended');
    assert.ok(bot._connGeneration > oldGeneration, 'reconnecting must bump the generation token');
    sock2.ev._emit('connection.update', { connection: 'open' });
    assert.notStrictEqual(bot._connectionWatchdog, oldWatchdog, 'a fresh watchdog interval should replace the old one');
  });

  await test('a transient close does not touch session files, only a real logout does', async () => {
    const bot = makeBot();
    const sessionFile = path.join(testRoot, 'session', 'creds.json');
    fs.writeFileSync(sessionFile, JSON.stringify({ me: { id: '10000000000@s.whatsapp.net' } }));

    const sock1 = makeFakeSocket();
    const sock2 = makeFakeSocket();
    socketQueue = [sock1, sock2];

    await connection.startConnection(bot);
    sock1.ev._emit('connection.update', { connection: 'open' });

    sock1.ev._emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { message: 'network drop' } },
    });

    assert.ok(fs.existsSync(sessionFile), 'session file must survive a transient disconnect');
    assert.ok(bot._reconnectTimer, 'a reconnect should be scheduled for a transient close');
    assert.ok(
      bot._reconnectTimer._idleTimeout >= 10000,
      `every automatic reconnect must honor the 10s minimum delay (observed: ${bot._reconnectTimer._idleTimeout}ms)`,
    );

    clearTimeout(bot._reconnectTimer);
    bot._reconnectTimer = null;
    await connection.startConnection(bot);
    assert.strictEqual(bot.sock, sock2, 'reconnect after a transient close should bring up the next socket');
    assert.ok(fs.existsSync(sessionFile), 'session file must still be intact after the reconnect completes');

    const sock3 = makeFakeSocket();
    socketQueue.push(sock3);
    sock2.ev._emit('connection.update', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: 401 } } },
    });
    assert.ok(!fs.existsSync(sessionFile), 'session dir must be cleared immediately on a real 401 logout');
  });

  await test('watchdog does not treat a resolved sendPresenceUpdate() as proof of health', async () => {
    const bot = makeBot();
    let presenceCalls = 0;
    socketQueue.length = 0;
    const sock = makeFakeSocket({
      queryImpl: async () => {
        throw new Error('simulated: no response from WhatsApp servers');
      },
    });
    sock.sendPresenceUpdate = async () => {
      presenceCalls++;
    };
    socketQueue.push(sock);
    await connection.startConnection(bot);
    sock.ev._emit('connection.update', { connection: 'open' });

    const nextSock = makeFakeSocket();
    socketQueue.push(nextSock);
    bot._lastLiveEventAt = Date.now() - (10 * 60 * 1000);
    for (let i = 0; i < 3; i++) {
      await bot._watchdogCycleFn();
    }
    assert.ok(sock.isEnded(), 'a socket whose query() always fails must eventually be replaced, regardless of sendPresenceUpdate() succeeding');
    assert.strictEqual(presenceCalls, 0, 'sendPresenceUpdate() must not even be tried while query() is available — it is not a valid substitute for the real probe');
  });

  await test('a hung message handler does not block later upsert batches', async () => {
    const bot = makeBot();
    bot._messageHandlerTimeoutMs = 10;
    const handledIds = [];
    bot.messageHandler = {
      handle: async (msg) => {
        handledIds.push(msg.key.id);
        if (msg.key.id === 'stuck') return new Promise(() => {});
      },
    };
    socketQueue.length = 0;
    const sock = makeFakeSocket();
    socketQueue.push(sock);
    await connection.startConnection(bot);

    const upsert = (id) => ({
      type: 'notify',
      messages: [{
        key: { id, remoteJid: '1234567890@s.whatsapp.net' },
        message: { conversation: `.${id}` },
      }],
    });
    sock.ev._emit('messages.upsert', upsert('stuck'));
    sock.ev._emit('messages.upsert', upsert('next'));

    const laterBatchHandled = await waitUntil(() => handledIds.includes('next'));
    assert.ok(laterBatchHandled, 'the next upsert batch should proceed after the stuck handler times out');
  });

  await test('alwaysOnline re-sends "available" when the connection opens; off = no presence sent', async () => {
    for (const [enabled, expectCalls] of [[true, true], [false, false]]) {
      const bot = makeBot();
      bot.config.alwaysOnline = enabled;
      const calls = [];
      socketQueue.length = 0;
      const sock = makeFakeSocket();
      sock.sendPresenceUpdate = async (...a) => { calls.push(a); };
      socketQueue.push(sock);
      await connection.startConnection(bot);
      sock.ev._emit('connection.update', { connection: 'open' });
      const sent = await waitUntil(() => calls.some((a) => a[0] === 'available' && a.length === 1), 300);
      assert.strictEqual(sent, expectCalls, `alwaysOnline=${enabled}: presence sent=${sent}`);
      clearInterval(bot._presenceTimer);
    }
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
                                 

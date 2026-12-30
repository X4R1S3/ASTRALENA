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

const { autoReadAllows } = require("./lib/autoRead");
const chalk = require("chalk");
const path = require("path");
const fs = require("fs-extra");
const { getContentType, downloadContentFromMessage, prepareWAMessageMedia, generateMessageIDV2 } = require("./lib/baileys");
const { applyFont } = require("./lib/fontEngine");
const { applyCaption } = require("./lib/captionEngine");
const mediaStore = require("./lib/mediaStore");
const { acquireProcessLock, releaseProcessLock } = require("./lib/processLock");
const tz = require("./lib/timezone");
tz.init();

function nigerianTime() {
  return new Date().toLocaleTimeString("en-NG", {
    timeZone: tz.get(),
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}
function nigerianDateTime() {
  return new Date().toLocaleString("en-NG", {
    timeZone: tz.get(),
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

const config = require("./config.json");

(function _validateConfig() {
  const problems = [];

  const ownerNum = (typeof config.owner === "object" ? config.owner?.number : config.owner) || "";
  if (!String(ownerNum).replace(/[^0-9]/g, "")) {
    problems.push('"owner" (or "owner.number") must be set to a phone number — owner-only commands and permission checks depend on it.');
  }

  if (typeof config.prefix !== "string" || !config.prefix.length) {
    console.log(chalk.yellow('[config] "prefix" missing/invalid — defaulting to "."'));
    config.prefix = ".";
  }
  if (!Array.isArray(config.mods)) config.mods = [];
  if (!Array.isArray(config.sudo)) config.sudo = [];
  if (config.mode !== "public" && config.mode !== "private") {
    console.log(chalk.yellow('[config] "mode" missing/invalid — defaulting to "public"'));
    config.mode = "public";
  }

  if (problems.length) {
    console.log(chalk.red("\n❌ config.json has problems that must be fixed before starting:"));
    problems.forEach((p) => console.log(chalk.red(`   - ${p}`)));
    console.log(chalk.red("Edit config.json and restart.\n"));
    process.exit(1);
  }
})();
const CommandHandler = require("./lib/commandHandler");
const MessageHandler = require("./lib/messageHandler");
const AntiSystems = require("./lib/antiSystems");
const AFKSystem = require("./lib/afkSystem");
const Permission = require("./lib/permission");
const Reloader = require("./lib/reloader");
const {
  startConnection,
  readMsgCache,
  writeMsgCache,
  flushPendingCredsSave,
} = require("./lib/connection");

function _logFatal(label, err) {
  const stamp = nigerianDateTime();
  const mem = process.memoryUsage();
  console.error(chalk.red(`[${label}] ${stamp}`));
  console.error(chalk.red(err?.stack || err));
  console.error(
    chalk.gray(
      `  rss=${(mem.rss / 1048576).toFixed(1)}MB heapUsed=${(mem.heapUsed / 1048576).toFixed(1)}MB`,
    ),
  );
}

process.on("uncaughtException", (err, origin) => {
  _logFatal(`uncaughtException] ${origin || ""}`, err);
  if (err && err.code === "ENOSPC") {
    console.error(chalk.red("[fatal] disk full (ENOSPC) — running emergency cleanup and continuing."));
    try { require("./utils/cleanup").emergencyCleanup(); } catch (e) { console.error(chalk.red(`[cleanup] ${e.message}`)); }
  }
});

process.on("unhandledRejection", (reason, promise) => {
  _logFatal("unhandledRejection", reason);
  if (reason && reason.code === "ENOSPC") {
    console.error(chalk.red("[fatal] disk full (ENOSPC) — running emergency cleanup and continuing."));
    try { require("./utils/cleanup").emergencyCleanup(); } catch (e) { console.error(chalk.red(`[cleanup] ${e.message}`)); }
  }
});

["./database", "./session", "./commands", "./plugins", "./lib"].forEach((d) => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});
[
  "./database/antilink.json",
  "./database/antispam.json",
  "./database/antitag.json",
  "./database/antigame.json",
  "./database/antigroupmention.json",
  "./database/antidelete.json",
  "./database/antiedit.json",
  "./database/variables.json",
  "./database/afk.json",
  "./database/warnings.json",
  "./database/sudo.json",
  "./database/notes.json",
  "./database/stickercmds.json",
  "./database/msgcache.json",
  "./database/muteusers.json",
  "./database/scheduledJobs.json",
  "./database/welcome.json",
  "./database/goodbye.json",
  "./database/autoreply.json",
  "./database/autoreact.json",
  "./database/mention_config.json",
  "./database/antiedit.json",
  "./database/groupEvents.json",
  "./database/muteSchedules.json",
  "./database/recurringSchedules.json",
].forEach((db) => {
  if (!fs.existsSync(db)) {
    const defaults = {
      "./database/antiedit.json": JSON.stringify(
        { chats: {}, _globalPriv: false, _mode: "dm" },
        null,
        2,
      ),
      "./database/antidelete.json": JSON.stringify(
        { enabled: false, mode: "dm" },
        null,
        2,
      ),
      "./database/autoreact.json": JSON.stringify(
        {
          enabled: false,
          emojis: [
            "😂",
            "🔥",
            "👍",
            "❤️",
            "😍",
            "🎉",
            "👏",
            "✨",
            "✅",
            "🙏",
            "❤️‍🔥",
            "👀",
          ],
        },
        null,
        2,
      ),
      "./database/mention_config.json": JSON.stringify(
        { active: false, action: "", emoji: "❤️‍🔥", text: "" },
        null,
        2,
      ),
    };
    fs.writeFileSync(db, defaults[db] || JSON.stringify({}, null, 2));
  }
});

for (const legacy of ["chatbotgroup", "chatbotdm", "chatbotglobal"]) {
  try {
    fs.unlinkSync(`./database/${legacy}.json`);
  } catch {}
}
try {
  const _varsPath = "./database/variables.json";
  if (fs.existsSync(_varsPath)) {
    const _vars = JSON.parse(fs.readFileSync(_varsPath, "utf8"));
    let _dirty = false;
    for (const k of ["AI_PROVIDER", "AI_API_KEY"]) {
      if (k in _vars) {
        delete _vars[k];
        _dirty = true;
      }
    }
    if (_dirty) fs.writeFileSync(_varsPath, JSON.stringify(_vars, null, 2));
  }
} catch {}

function _serializeForCache(obj) {
  if (Buffer.isBuffer(obj))
    return { __buf: true, data: obj.toString("base64") };
  if (Array.isArray(obj)) return obj.map(_serializeForCache);
  if (obj && typeof obj === "object") {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = _serializeForCache(obj[k]);
    return out;
  }
  return obj;
}
function _deserializeFromCache(obj) {
  if (
    obj &&
    typeof obj === "object" &&
    obj.__buf &&
    typeof obj.data === "string"
  ) {
    return Buffer.from(obj.data, "base64");
  }
  if (Array.isArray(obj)) return obj.map(_deserializeFromCache);
  if (obj && typeof obj === "object") {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = _deserializeFromCache(obj[k]);
    return out;
  }
  return obj;
}
const _RECOVERABLE_MEDIA_TYPES = [
  "imageMessage",
  "videoMessage",
  "audioMessage",
  "documentMessage",
  "stickerMessage",
];
const _MEDIA_CATEGORY = {
  imageMessage: "image",
  videoMessage: "video",
  audioMessage: "audio",
  documentMessage: "document",
  stickerMessage: "sticker",
};

const MEDIA_DOWNLOAD_MAX_CONCURRENCY = 4;
const MEDIA_DOWNLOAD_MAX_QUEUE = 200;
let _mediaDownloadActive = 0;
const _mediaDownloadQueue = [];

function _pumpMediaDownloadQueue() {
  while (_mediaDownloadActive < MEDIA_DOWNLOAD_MAX_CONCURRENCY && _mediaDownloadQueue.length) {
    const job = _mediaDownloadQueue.shift();
    _mediaDownloadActive++;
    job()
      .catch(() => {})
      .finally(() => {
        _mediaDownloadActive--;
        _pumpMediaDownloadQueue();
      });
  }
}

function _queueMediaDownload(job) {
  if (_mediaDownloadQueue.length >= MEDIA_DOWNLOAD_MAX_QUEUE) {
    _mediaDownloadQueue.shift();
  }
  _mediaDownloadQueue.push(job);
  _pumpMediaDownloadQueue();
}

function _unwrapMessage(message) {
  if (!message || typeof message !== "object") return message;
  const wrapperKeys = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "viewOnceMessageV2Extension",
    "documentWithCaptionMessage",
  ];
  for (const key of wrapperKeys) {
    if (message[key]?.message) return _unwrapMessage(message[key].message);
  }
  return message;
}

class ASTRALENAAI {
  constructor() {
    this.sock = null;
    this.commands = new Map();
    this.config = config;
    try {
      const vars = JSON.parse(
        require("fs-extra").readFileSync("./database/variables.json", "utf8"),
      );
      for (const [k, v] of Object.entries(vars)) {
        const num = Number(v);
        this.config[k] = v !== "" && !isNaN(num) ? num : v;
      }

      const fs = require("fs-extra");
      const autoreplyPath = "./database/autoreply.json";
      const autoreplyDb = fs.existsSync(autoreplyPath)
        ? JSON.parse(fs.readFileSync(autoreplyPath, "utf8"))
        : {};

      const triggerList = String(
        this.config.AUTOREPLY || autoreplyDb.trigger || autoreplyDb.triggers || "",
      )
        .split(/[|,\n]+/)
        .map((part) => String(part).trim())
        .filter(Boolean);

      if (triggerList.length) {
        autoreplyDb.enabled = autoreplyDb.enabled !== false;
        autoreplyDb.trigger = autoreplyDb.trigger || triggerList[0];
        autoreplyDb.triggers = [...new Set([
          ...(Array.isArray(autoreplyDb.triggers) ? autoreplyDb.triggers : []),
          ...triggerList,
        ])];
        this.config.AUTOREPLY = triggerList.join(",");
        fs.writeFileSync(autoreplyPath, JSON.stringify(autoreplyDb, null, 2));
      }
    } catch {}
    Object.defineProperty(this, "prefix", {
      get: () => {
        const raw = this.config.prefix;
        if (raw === null || raw === undefined) return ".";
        const str = String(raw).trim();
        if (str === "" || str.toLowerCase() === "null" || str.toLowerCase() === "none") return "";
        return str;
      },
      set: (v) => {
        this.config.prefix = v;
      },
      configurable: true,
    });
    this.commandHandler = new CommandHandler(this);
    this.messageHandler = new MessageHandler(this);
    this.antiSystems = new AntiSystems(this);
    this.afkSystem = new AFKSystem(this);
    this.permission = new Permission(this);
    this.reloader = new Reloader(this);
    this.totalCmds = 0;
    this.successCmds = 0;
    this.failedCmds = 0;
    this._heartbeatInterval = null;
    this._connectionHeartbeat = null;
    this._reconnectAttempts = 0;
  }

  _startHealthServer() {
    if (this._healthServer) return;
    try {
      const http = require('http');
      const port = process.env.PORT || 3000;
      this._healthServer = http.createServer((req, res) => {
        const now = Date.now();
        const urlPath = String(req.url || '/').split('?')[0];
        if (urlPath === '/live' || urlPath === '/ready') {
          let ready = false;
          if (urlPath === '/ready') {
            try { ready = !!(this.sock && this.sock.user && require('./lib/healthMonitor').wsState(this).open); } catch {}
          }
          const ok = urlPath === '/live' || ready;
          res.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: urlPath === '/live' ? 'alive' : ready ? 'ready' : 'not_ready', uptimeSec: Math.floor(process.uptime()) }));
          return;
        }
        const socketUserPresent = !!(this.sock && this.sock.user);
        const lastInboundEventAt = this._lastLiveEventAt || null;
        const lastOutboundSuccessAt = this._lastOutboundSuccessAt || null;
        const commandPipelineHealthy =
          socketUserPresent &&
          (!lastInboundEventAt || now - lastInboundEventAt < 30 * 60 * 1000);
        const supervisorState = socketUserPresent
          ? "OPEN"
          : this._startingConnection
            ? "STARTING"
            : this._reconnectTimer
              ? "RECONNECT_WAIT"
              : "IDLE";
        const mem = process.memoryUsage();
        const body = {
          status: socketUserPresent && commandPipelineHealthy ? 'ok' : 'degraded',
          uptimeSec: Math.floor(process.uptime()),
          socketUserPresent,
          supervisorState,
          currentGeneration: this._connGeneration || 0,
          lastInboundEventAt,
          lastOutboundSuccessAt,
          reconnectCount: this._reconnectCount || 0,
          lastDisconnectCode: this._lastDisconnectCode ?? null,
          lastDisconnectReason: this._lastDisconnectReason || null,
          commandPipelineHealthy,
          memory: {
            rssMB: +(mem.rss / 1048576).toFixed(1),
            heapUsedMB: +(mem.heapUsed / 1048576).toFixed(1),
          },
        };
        res.writeHead(body.status === 'ok' ? 200 : 503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      });
      this._healthServer.listen(port, () => {
        console.log(chalk.blue(`[health] listening on port ${port}`));
      });
      this._healthServer.on('error', (e) => {
        console.log(chalk.yellow(`[health] server error (non-fatal): ${e.message}`));
      });
    } catch (e) {
      console.log(chalk.yellow(`[health] could not start: ${e.message}`));
    }
  }

  async start() {
    const sessionDirForLock = path.join(__dirname, 'session');
    const lockResult = await this._acquireProcessLockWithRetry(sessionDirForLock);
    if (!lockResult.ok) {
      console.log(chalk.red(`\n❌ ${lockResult.reason}\n`));
      process.exit(1);
      return;
    }
    this._processLockSessionDir = sessionDirForLock;

    this.restartCount = Math.max(require('./lib/restartCounter').bumpRestartCount() - 1, 0);

    this._startHealthServer();
    try { require('./utils/cleanup').startCleanup(); } catch (e) { console.log(chalk.yellow(`[cleanup] could not start: ${e.message}`)); }
    this._startDiagnosticsLog();
    this._startLoopWatch();
    try { require("./lib/healthMonitor").start(this); } catch (e) { console.error("[health] monitor not started:", e.message); }
    await require('./lib/startupUpdate').run(this.config);
    const { loaded, failed } = await this.reloader.loadCommands();
    if (failed > 0) console.log(chalk.red(`${failed} commands failed to load`));
    try {
      await require('./lib/webCapture').ensureChromiumInstalled();
    } catch (error) {
      console.error(`[web-capture] ${error.code || 'STARTUP_ERROR'}: ${error.message}`);
    }
    this.successCmds = loaded;
    await startConnection(this);
  }

  async _acquireProcessLockWithRetry(sessionDir, { retries = 25, intervalMs = 1200 } = {}) {
    let announced = false;
    for (let attempt = 0; ; attempt++) {
      const result = acquireProcessLock(sessionDir);
      if (result.ok || attempt >= retries) return result;
      if (!announced) {
        announced = true;
        console.log(chalk.yellow(`[lock] session still held by pid ${result.holderPid} — waiting for it to finish shutting down...`));
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  _startLoopWatch() {
    if (this._loopWatch) return;
    const TICK = 1000, WARN_MS = 3000, QUIET_MS = 30000;
    let last = Date.now(), lastCpu = process.cpuUsage(), lastWarn = 0;
    this._loopWatch = setInterval(() => {
      const now = Date.now();
      const wall = now - last;
      const lag = wall - TICK;
      const cpu = process.cpuUsage(lastCpu);
      last = now; lastCpu = process.cpuUsage();
      if (lag < WARN_MS || now - lastWarn < QUIET_MS) return;
      lastWarn = now;
      const busyMs = Math.round((cpu.user + cpu.system) / 1000);
      const verdict = busyMs / wall > 0.5
        ? "the bot itself was busy / blocked"
        : "the process got almost no CPU — the host starved or throttled it";
      console.log(chalk.yellow(`[event-loop] frozen for ${(lag / 1000).toFixed(1)}s (cpu busy ${busyMs}ms of ${wall}ms) — ${verdict}`));
    }, TICK);
    this._loopWatch.unref?.();
  }

  _startDiagnosticsLog() {
    if (this._diagnosticsInterval) return;
    const DIAG_INTERVAL_MS = 15 * 60 * 1000;
    const sessionDir = path.join(__dirname, 'session');
    const log = () => {
      const mem = process.memoryUsage();
      let freeDiskMB = 'n/a';
      try {
        const st = fs.statfsSync(__dirname);
        freeDiskMB = ((st.bfree * st.bsize) / 1048576).toFixed(0);
      } catch {}
      let sessionFileCount = 'n/a';
      try {
        sessionFileCount = fs.readdirSync(sessionDir).length;
      } catch {}
      console.log(
        chalk.gray(
          `[diagnostics] uptimeSec=${Math.floor(process.uptime())} ` +
            `rssMB=${(mem.rss / 1048576).toFixed(1)} heapMB=${(mem.heapUsed / 1048576).toFixed(1)} ` +
            `freeDiskMB=${freeDiskMB} sessionFiles=${sessionFileCount} ` +
            `reconnects=${this._reconnectCount || 0} lastDisconnectCode=${this._lastDisconnectCode ?? 'n/a'}`,
        ),
      );
    };
    log();
    this._diagnosticsInterval = setInterval(log, DIAG_INTERVAL_MS);
    this._diagnosticsInterval.unref?.();
  }

  _antiDeleteOn() {
    const now = Date.now();
    if (this._adAt && now - this._adAt < 5000) return this._adOn;
    let on = false;
    try { on = !!JSON.parse(fs.readFileSync("./database/antidelete.json", "utf8")).enabled; } catch {}
    this._adOn = on;
    this._adAt = now;
    return on;
  }

  _cacheMessage(msg) {
    try {
      const messageStore = require('./lib/messageStore');
      messageStore.saveMessage(msg);
      const typeForStore = getContentType(msg.message || {});
      const innerForStore = msg.message?.[typeForStore];
      if (innerForStore && ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'].includes(typeForStore)) {
        messageStore.saveMedia(msg.key, { type: typeForStore, message: _serializeForCache(innerForStore) });
      }
      const cache = readMsgCache();
      const realMessage = _unwrapMessage(msg.message);
      const type = getContentType(realMessage);
      const inner = realMessage[type];
      let text = "";
      if (typeof inner === "string") text = inner;
      else text = inner?.text || inner?.caption || inner?.conversation || "";
      const sender = msg.key.participant
        ? msg.key.participant.replace(/:[0-9]+@/, "@")
        : msg.key.remoteJid.replace(/:[0-9]+@/, "@");
      const mediaUrl = inner?.url || inner?.directPath || null;

      let media = null;
      if (
        _RECOVERABLE_MEDIA_TYPES.includes(type) &&
        inner &&
        typeof inner === "object"
      ) {
        media = { type, msg: _serializeForCache(inner) };

        const cat = _MEDIA_CATEGORY[type];
        if (cat && this._antiDeleteOn()) {
          _queueMediaDownload(async () => {
            const stream = await downloadContentFromMessage(inner, cat);
            const chunks = [];
            for await (const chunk of stream) chunks.push(chunk);
            const buf = Buffer.concat(chunks);
            if (buf.length) {
              mediaStore.save(msg.key, buf, {
                type,
                mimetype: inner.mimetype,
                fileName: inner.fileName,
                ptt: !!inner.ptt,
              });
            }
          });
        }
      }

      cache[msg.key.id] = {
        id: msg.key.id,
        chat: msg.key.remoteJid,
        sender,
        type,
        text,
        mediaUrl,
        media,
        pushName: msg.pushName || "",
        ts: Date.now(),
      };
      writeMsgCache(cache);
    } catch {}
  }

  async _sendRecoveredMedia(dest, cat, buf, meta, formatted, mentions) {
    if (cat === "image") {
      await this.sendMessage(dest, { image: buf, caption: formatted, mentions }).catch(() => {});
    } else if (cat === "video") {
      await this.sendMessage(dest, { video: buf, caption: formatted, mentions }).catch(() => {});
    } else if (cat === "document") {
      await this.sendMessage(dest, {
        document: buf,
        mimetype: meta.mimetype || "application/octet-stream",
        fileName: meta.fileName || "recovered_file",
      }).catch(() => {});
      await this.sendMessage(dest, { text: formatted, mentions }).catch(() => {});
    } else if (cat === "audio") {
      await this.sendMessage(dest, {
        audio: buf,
        mimetype: meta.mimetype || "audio/ogg; codecs=opus",
        ptt: !!meta.ptt,
      }).catch(() => {});
      await this.sendMessage(dest, { text: formatted, mentions }).catch(() => {});
    } else if (cat === "sticker") {
      await this.sendMessage(dest, { sticker: buf }).catch(() => {});
      await this.sendMessage(dest, { text: formatted, mentions }).catch(() => {});
    } else {
      return false;
    }
    return true;
  }

  async _handleAntiDelete(revokedKey, fallbackChat) {
    try {
      const chat = revokedKey?.remoteJid || fallbackChat;
      const msgId = revokedKey?.id;
      if (!chat || !msgId) return;

      const isGroup = chat.endsWith("@g.us");
      const isStatus = chat === "status@broadcast";
      if (isStatus) return;

      let db = {};
      try {
        db = JSON.parse(fs.readFileSync("./database/antidelete.json", "utf8"));
      } catch {}

      if (!db.enabled) return;

      const mode = db.mode || "dm";
      const ownerDM =
        (typeof this.config.owner === "object"
          ? this.config.owner?.number
          : this.config.owner) || "";
      const cache = readMsgCache();
      const cached = cache[msgId];

      const deleter = (
        revokedKey?.participant ||
        revokedKey?.remoteJid ||
        ""
      ).replace(/:[0-9]+@/, "@");
      const senderJid = cached?.sender || deleter;
      const senderNum = senderJid.split("@")[0];
      const deleterNum = deleter.split("@")[0];
      const pushName = cached?.pushName || senderNum;
      const time = nigerianTime();

      let msgContent = "(message not cached)";
      if (cached) {
        if (cached.text) msgContent = cached.text;
        else if (cached.type === "imageMessage")
          msgContent = "[Image]" + (cached.text ? ` ${cached.text}` : "");
        else if (cached.type === "videoMessage")
          msgContent = "[Video]" + (cached.text ? ` ${cached.text}` : "");
        else if (cached.type === "audioMessage") msgContent = "[Voice message]";
        else if (cached.type === "stickerMessage") msgContent = "[Sticker]";
        else if (cached.type === "documentMessage") msgContent = "[Document]";
      }

      let formatted = `╭─❍ *ANTI-DELETE ALERT*\n`;

      if (isGroup) {
        let groupName = "Unknown Group";
        try {
          const meta = await this.sock.groupMetadata(chat);
          groupName = meta.subject || groupName;
        } catch {}
        formatted += `_❏◦Group_ •⌲ ${groupName}
`;
        formatted += `_𓋎◦Sender_ •⌲ @${senderNum} (${pushName})
`;
        formatted += `_❏◦Deleted by_ •⌲ @${deleterNum}
`;
      } else {
        formatted += `_❏��Chat_ •⌲ ${pushName}
`;
        formatted += `_𓋎◦Sender_ •⌲ @${senderNum}
`;
      }

      formatted += `╰┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ᕗ
`;
      formatted += `_*⎙ Original message:*_
☇
${msgContent}

`;
      formatted += `✐ ${time} (NG)`;

      const mentions = [senderJid];
      if (deleter && deleter !== senderJid) mentions.push(deleter);

      const dest = mode === "chat" ? chat : ownerDM;

      const stored = mediaStore.get(revokedKey);
      if (stored?.buffer?.length) {
        try {
          const cat = _MEDIA_CATEGORY[stored.type];
          if (cat) {
            const sent = await this._sendRecoveredMedia(dest, cat, stored.buffer, stored, formatted, mentions);
            if (sent) {
              mediaStore.remove(revokedKey);
              return;
            }
          }
        } catch (e) {
          console.error("[AntiDelete media recovery - store]", e.message);
        }
      }

      if (cached?.media?.msg) {
        try {
          const cat = _MEDIA_CATEGORY[cached.media.type];
          if (cat) {
            const mediaMsg = _deserializeFromCache(cached.media.msg);
            const stream = await downloadContentFromMessage(mediaMsg, cat);
            const chunks = [];
            for await (const chunk of stream) chunks.push(chunk);
            const buf = Buffer.concat(chunks);

            if (buf.length > 0) {
              const sent = await this._sendRecoveredMedia(dest, cat, buf, mediaMsg, formatted, mentions);
              if (sent) return;
            }
          }
        } catch (e) {
          console.error("[AntiDelete media recovery - live]", e.message);
        }
      }

      await this.sendMessage(dest, { text: formatted, mentions }).catch(
        () => {},
      );
    } catch (err) {
      console.error("AntiDelete error:", err.message);
    }
  }

  async _handleAntiEdit(editedKey, editedMsg, fallbackChat) {
    try {
      const chat = editedKey?.remoteJid || fallbackChat;
      const msgId = editedKey?.id;
      if (!chat || !msgId) return;

      const isGroup = chat.endsWith("@g.us");
      const isPrivate = !isGroup;

      let db = { chats: {}, _globalPriv: false, _mode: "dm" };
      try {
        db = JSON.parse(fs.readFileSync("./database/antiedit.json", "utf8"));
      } catch {}
      if (!db.chats) db.chats = {};

      const enabledForChat = !!db.chats[chat];
      const enabledGlobally = isPrivate && !!db._globalPriv;
      if (!enabledForChat && !enabledGlobally) return;

      const mode = db._mode || "dm";
      const ownerDM =
        (typeof this.config.owner === "object"
          ? this.config.owner?.number
          : this.config.owner) || "";
      const cache = readMsgCache();
      const cached = cache[msgId];

      const editor = (
        editedKey?.participant ||
        editedKey?.remoteJid ||
        ""
      ).replace(/:[0-9]+@/, "@");
      const senderJid = cached?.sender || editor;
      const senderNum = senderJid.split("@")[0];
      const pushName = cached?.pushName || senderNum;
      const time = nigerianTime();

      const originalText = cached?.text || "(original not cached)";

      let newText = "";
      try {
        const inner =
          editedMsg?.editedMessage ||
          editedMsg?.message?.editedMessage ||
          editedMsg?.protocolMessage?.editedMessage;
        newText = inner?.conversation || inner?.extendedTextMessage?.text || "";
        if (!newText) {
          const str = JSON.stringify(editedMsg || {});
          const match = str.match(/"(?:conversation|text)":"(.*?)"/);
          if (match) newText = match[1].replace(/\\n/g, "\n");
        }
      } catch {}

      let formatted = `╭─❍ *ANTI-EDIT ALERT*\n`;

      if (isGroup) {
        let groupName = "Unknown Group";
        try {
          const meta = await this.sock.groupMetadata(chat);
          groupName = meta.subject || groupName;
        } catch {}
        formatted += `_❏◦Group_ •⌲ ${groupName}
`;
        formatted += `_𓋎◦Sender_ •⌲ @${senderNum} (${pushName})
`;
      } else {
        formatted += `_❏◦Chat_ •⌲ ${pushName}
`;
        formatted += `_𓋎◦Sender_ •⌲ @${senderNum}
`;
      }

      formatted += `╰┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ᕗ
`;
      formatted += `_*⎙ Before (Original):*_
☇
${originalText}

`;
      formatted += `_*✎ After (Edited):*_
☇
${newText || "(could not read new text)"}

`;
      formatted += `✐ ${time} (NG)`;

      const mentions = [senderJid];
      if (editor && editor !== senderJid) mentions.push(editor);

      const dest = mode === "chat" ? chat : ownerDM;
      await this.sendMessage(dest, { text: formatted, mentions }).catch(
        () => {},
      );

      if (cached && newText) {
        cache[msgId].text = newText;
        writeMsgCache(cache);
      }
    } catch (err) {
      console.error("AntiEdit error:", err.message);
    }
  }

  async sendStartupMessage() {
    const c = this.config;
    const fs2 = require("fs-extra");
    const getDb = (p, def) => {
      try {
        return JSON.parse(fs2.readFileSync(p, "utf8"));
      } catch {
        return def;
      }
    };
    const antiDelDb = getDb("./database/antidelete.json", { enabled: false, mode: "dm" });
    const antiEditDb = getDb("./database/antiedit.json", { chats: {}, _globalPriv: false, _mode: "dm" });
    const autoSaveStatusDb = getDb("./database/autosavestatus.json", { enabled: false, mode: "dm" });

    const CHANNEL_LINK =
      "https://whatsapp.com/channel/0029Vb6sMEy96H4VI2w3I50F";
    const GROUP_LINK =
      "https://chat.whatsapp.com/L5gckU4nNCq3bTH45tLB37?s=cl&p=a&mlu=4&ilr=4&iam=2";
    const prefix = c.prefix || ".";
    const ownerNum =
      (typeof c.owner === "object" ? c.owner?.number : c.owner) || "";
    const ownerJid = ownerNum.replace(/[^0-9]/g, "") + "@s.whatsapp.net";
    const version = require("./package.json").version || "3.0.0";

    let totalCmds = this.successCmds;
    try {
      totalCmds = this.commandHandler.getCommandCount();
    } catch {}

    const statusViewOn = c.statusView?.enabled === true;
    const likeStatusOn = c.statusReact?.enabled === true;
    const saveStatusOn = autoSaveStatusDb.enabled === true;

    const antiDeleteOn = antiDelDb.enabled === true;
    const antiDeleteOwner = (antiDelDb.mode || "dm") === "dm";

    const antiEditOn =
      antiEditDb._globalPriv === true ||
      Object.keys(antiEditDb.chats || {}).length > 0;

    const startupText = `ᆫ *CONNECTED* ᄀ
々 *VERSION:* ${version}
々 *PREFIX:* ${prefix}
々 *COMMANDS:* ${totalCmds}
々 *MODE:* ${c.mode || "private"}
々 *TIMEZONE:* ${tz.get()}
々 *STATUS VIEW:* ${statusViewOn ? "✓" : "✗"}
々 *LIKE STATUS:* ${likeStatusOn ? "✓" : "✗"}
々 *SAVE STATUS:* ${saveStatusOn ? "✓" : "✗"}
々 *ANTIDELETE:* ${antiDeleteOn ? `✓ (${antiDeleteOwner ? "owner" : "chat"})` : "✗"}
々 *ANTIEDIT:* ${antiEditOn ? "✓" : "✗"}

*Support:* ${GROUP_LINK}

*Channel:* ${CHANNEL_LINK}`;

    try {
      await this._sendAsGroupInviteCard(ownerJid, startupText, GROUP_LINK);
    } catch (e) {
      console.log("[Startup] error:", e.message);
    }
  }

  async _sendAsGroupInviteCard(jid, text, groupLink) {
    const inviteCode = groupLink.split("chat.whatsapp.com/")[1]?.split(/[?\s]/)[0];
    if (!inviteCode) {
      return this.sock.sendMessage(jid, { text });
    }

    try {
      const info = await this.sock.groupGetInviteInfo(inviteCode);
      const groupJid = info.id;
      const groupName = info.subject || "WhatsApp Group";
      const memberCount = info.size ?? info.participants?.length;

      let photoUrl = null;
      try {
        photoUrl = await this.sock.profilePictureUrl(groupJid, "image");
      } catch {}

      let hq = null;
      let smallThumb = null;
      if (photoUrl) {
        try {
          const prepared = await prepareWAMessageMedia(
            { image: { url: photoUrl } },
            { upload: this.sock.waUploadToServer, mediaTypeOverride: "thumbnail-link" },
          );
          hq = prepared.imageMessage;
          smallThumb = hq?.jpegThumbnail ? Buffer.from(hq.jpegThumbnail) : null;
        } catch (err) {
          console.log("[Startup] group thumb upload failed:", err.message);
        }
      }

      const message = {
        extendedTextMessage: {
          text,
          matchedText: groupLink,
          canonicalUrl: groupLink,
          title: groupName,
          description: memberCount != null
            ? `${memberCount} members · WhatsApp Group Invite`
            : "WhatsApp Group Invite",
          previewType: 5,
          jpegThumbnail: smallThumb || undefined,
          ...(hq
            ? {
                thumbnailDirectPath: hq.directPath,
                mediaKey: hq.mediaKey,
                mediaKeyTimestamp: hq.mediaKeyTimestamp,
                thumbnailWidth: hq.width,
                thumbnailHeight: hq.height,
                thumbnailSha256: hq.fileSha256,
                thumbnailEncSha256: hq.fileEncSha256,
              }
            : {}),
        },
      };

      const messageId = generateMessageIDV2(this.sock.user.id);
      return this.sock.relayMessage(jid, message, { messageId });
    } catch (err) {
      console.log("[Startup] group invite preview failed, sending plain text:", err.message);
      return this.sock.sendMessage(jid, { text });
    }
  }

  async handleGroupUpdate({ id, participants, action, author, authorPn }) {
  try {
    const toggles = JSON.parse(fs.readFileSync('./database/botToggle.json', 'utf8'));
    if (toggles[id]?.enabled === false) return;
  } catch {}

  if (action === 'promote' || action === 'demote') {
    try { await this.antiSystems?.checkAdminChange(id, participants, action, author, authorPn); }
    catch (e) { console.error('[AdminChange]', e.message); }
    return;
  }
    let eventsDb = {};
    try { eventsDb = JSON.parse(fs.readFileSync('./database/groupEvents.json', 'utf8')); } catch {}
    const cfg = eventsDb[id] || {};

    if (action === 'add') {
      try {
        const autoLeave = require('./plugins/autoleave');
        if (await autoLeave.onGroupJoin(this, id, participants)) return;
      } catch (e) { if (e?.code !== 'MODULE_NOT_FOUND') console.error('[AutoLeave]', e.message); }

      try { await this.antiSystems?.checkGroupJoin(id, participants); } catch (e) { console.error('[GroupJoin]', e.message); }

      const enabled = cfg.welcomeEnabled === true;
      if (!enabled) return;

      let meta = null;
      try {
        meta = await Promise.race([
          this.sock.groupMetadata(id),
          new Promise((_, reject) => setTimeout(() => reject(new Error('groupMetadata timed out')), 5000)),
        ]);
      } catch {}

      const FALLBACK_IMG = 'https://cdn.crysnovax.link/files/1783714628716-ef111032-d7c1-47b0-b9f1-35f87994171b.jpeg';

      for (const rawUser of participants) {
        const user = typeof rawUser === 'string' ? rawUser : (rawUser?.id || rawUser?.jid || '');
        if (!user) continue;

        const botNum  = (this.sock.user?.id || '').replace(/:[0-9]+@/, '@').split('@')[0].replace(/[^0-9]/g, '');
        const userNum = user.replace(/:[0-9]+@/, '@').split('@')[0].replace(/[^0-9]/g, '');
        if (botNum && userNum === botNum) continue;

        try {
          const groupName   = meta?.subject || 'the group';
          const memberCount = meta?.participants?.length ?? '?';

          const defaultMsg =
`╔════〔 𝗖𝗢𝗗𝗘𝗫 𝗔𝗜 〕════❒
║╭────────────────────◆
║│ ❒ *WELCOME:* ${groupName}
║│ ❒ *USER:* @${user.split('@')[0]}
║│ ❒ *TOTAL MEMBERS:* ${memberCount}
║│
║│ ☙ *_WELCOME TO THE GROUP_!*
║╰────────────────────◆   

 𝓬𝓸𝓭𝓮𝔁𝓿𝓮𝓻𝓲𝓯𝓲𝓮𝓭  
 ═══════════════════❒`;

          const msg = cfg.welcome
            ? cfg.welcome
                .replace(/@user/gi,  `@${user.split('@')[0]}`)
                .replace(/\{user\}/gi,  `@${user.split('@')[0]}`)
                .replace(/\{group\}/gi, groupName)
                .replace(/\{count\}/gi, String(memberCount))
            : defaultMsg;

          let ppUrl = null;
          try { ppUrl = await this.sock.profilePictureUrl(user, 'image'); } catch {}
          const imgSrc = ppUrl || FALLBACK_IMG;
          await this.sendMessage(id, { image: { url: imgSrc }, caption: msg, mentions: [user] });
        } catch (e) { console.error('[Welcome]', e.message); }
      }

    } else if (action === 'remove') {
      const enabled = cfg.goodbyeEnabled === true;
      if (!enabled) return;

      let meta = null;
      try {
        meta = await Promise.race([
          this.sock.groupMetadata(id),
          new Promise((_, reject) => setTimeout(() => reject(new Error('groupMetadata timed out')), 5000)),
        ]);
      } catch {}

      const FALLBACK_IMG = 'https://cdn.crysnovax.link/files/1783714628716-ef111032-d7c1-47b0-b9f1-35f87994171b.jpeg';

      for (const rawUser of participants) {
        const user = typeof rawUser === 'string' ? rawUser : (rawUser?.id || rawUser?.jid || '');
        if (!user) continue;

        try {
          const groupName   = meta?.subject || 'the group';
          const memberCount = meta?.participants?.length ?? '?';

          const defaultMsg =
`╔════〔 𝗖𝗢𝗗𝗘𝗫 𝗔𝗜 〕════❒
║╭────────────────────◆
║│ ❒ *GROUP:* ${groupName}
║│ ❒ *USER:* @${user.split('@')[0]}
║│ ❒ *TOTAL MEMBERS:* ${memberCount}
║│
║│ ☙ *_GOODBYE! WE'LL MISS YOU_!*
║╰────────────────────◆   

 𝓬𝓸𝓭𝓮𝔁𝓿𝓮𝓻𝓲𝓯𝓲𝓮𝓭     
 ═══════════════════❒`;

          const msg = cfg.goodbye
            ? cfg.goodbye
                .replace(/@user/gi,  `@${user.split('@')[0]}`)
                .replace(/\{user\}/gi,  `@${user.split('@')[0]}`)
                .replace(/\{group\}/gi, groupName)
                .replace(/\{count\}/gi, String(memberCount))
            : defaultMsg;

          let ppUrl = null;
          try { ppUrl = await this.sock.profilePictureUrl(user, 'image'); } catch {}
          const imgSrc = ppUrl || FALLBACK_IMG;
          await this.sendMessage(id, { image: { url: imgSrc }, caption: msg, mentions: [user] });
        } catch (e) { console.error('[Goodbye]', e.message); }
      }
    }
  }

  async sendMessage(jid, content, options = {}) {
    try {
      const { skipBotFont = false, ...sendOptions } = options;
      const fontNum = this.config.BOT_FONT || 0;
      if (!skipBotFont && typeof content.text === "string" && fontNum > 0)
        content.text = applyFont(content.text, fontNum);
      if (!skipBotFont && typeof content.caption === "string" && fontNum > 0)
        content.caption = applyFont(content.caption, fontNum);

      applyCaption(content);

      const sent = await this.sock.sendMessage(jid, content, sendOptions);
      if (autoReadAllows(this.config, jid) && sent?.key)
        await this.sock.readMessages([sent.key]).catch(() => {});
      return sent;
    } catch (err) {
      console.error("sendMessage error:", err.message);
    }
  }

  getCommands() {
    return this.commands;
  }

  reloadVariables() {
    const vars = JSON.parse(require("fs-extra").readFileSync("./database/variables.json", "utf8"));
    for (const [k, v] of Object.entries(vars)) {
      const num = Number(v);
      this.config[k] = v !== "" && !isNaN(num) ? num : v;
    }
    return Object.keys(vars).length;
  }
}

const bot = new ASTRALENAAI();
bot.start().catch((err) => {
  console.error(chalk.red("Startup error (process will stay alive):"), err);
});

let _shuttingDown = false;
function _gracefulShutdown(signal) {
  if (_shuttingDown) return;
  _shuttingDown = true;
  bot._shuttingDown = true;
  console.log(chalk.yellow(`[shutdown] received ${signal}, shutting down gracefully...`));
  for (const k of ["_reconnectTimer", "_connectionWatchdog", "_sessionRefreshTimer", "_stableResetTimer", "_startupMessageTimer", "_heartbeatInterval", "_presenceTimer"]) {
    try { if (bot[k]) { clearTimeout(bot[k]); clearInterval(bot[k]); bot[k] = null; } } catch {}
  }
  try { flushPendingCredsSave(); } catch {}
  try { require("./utils/cleanup").stopCleanup(); } catch {}
  try { if (bot._diagnosticsInterval) clearInterval(bot._diagnosticsInterval); } catch {}
  try { if (bot._loopWatch) clearInterval(bot._loopWatch); } catch {}
  try { require("./lib/healthMonitor").stop(bot); } catch {}
  try { if (bot._healthServer) bot._healthServer.close(); } catch {}
  try { if (bot.sock) bot.sock.end(); } catch {}
  try { if (bot._processLockSessionDir) releaseProcessLock(bot._processLockSessionDir); } catch {}
  setTimeout(() => process.exit(0), 500).unref?.();
}
process.on("SIGINT", () => _gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => _gracefulShutdown("SIGTERM"));
process.on("exit", () => {
  try { if (bot._processLockSessionDir) releaseProcessLock(bot._processLockSessionDir); } catch {}
});

module.exports = bot;

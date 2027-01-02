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

const { autoReadAllows } = require("./autoRead");
const { getContentType, downloadContentFromMessage } = require("./baileys");
const fs = require("fs-extra");
const path = require("path");
const tz = require("./timezone");
const { CAPTION } = require("./captionEngine");

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const STICKER_COMMANDS_DB = path.join(PROJECT_ROOT, 'database', 'sticker_cmds.json');


class MessageHandler {
  constructor(bot) {
    this.bot = bot;
    if (!(Number(bot._messageHandlerTimeoutMs) > 0)) {
      bot._messageHandlerTimeoutMs = Number(process.env.MESSAGE_HANDLER_TIMEOUT_MS) || 20000;
    }
    try { require("./badMacHeal").init(bot); } catch (e) { console.error("[bad-mac-heal] not started:", e.message); }
  }

  _startDedupSweep() {
    if (this._dedupSweepTimer) return;
    this._dedupSweepTimer = setInterval(() => {
      if (this._processedIds) this._processedIds.clear();
    }, 5 * 60 * 1000);
    this._dedupSweepTimer.unref?.();
  }

  _argv(m, args) {
    const argv = Array.isArray(args) ? args.slice() : [];
    argv.args = argv;
    argv.reply = typeof m?.reply === 'function'
      ? (t, o = {}, sendOptions = {}) => m.reply(t, o, sendOptions)
      : (t, o = {}, sendOptions = {}) => this.bot.sendMessage(
        m?.chat,
        { text: String(t), ...o },
        { ...(m?.key ? { quoted: m } : {}), ...sendOptions }
      );
    argv.prefix = this.bot.prefix;
    argv.sock = this.bot.sock;
    argv.bot = this.bot;
    return argv;
  }

  _cleanCommandReply(value) {
    return String(value ?? '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n[ \t]+/g, '\n')
      .trim();
  }

  _commandContext() {
    const bot = this.bot;
    const socket = bot.sock;
    const context = Object.create(bot);
    context.sock = new Proxy(socket, {
      get(target, property) {
        if (property === 'sendMessage') {
          return (jid, content, options) => {
            if (content && typeof content === 'object' && (content.chatTheme !== undefined || content.protocolMessage !== undefined)) {
              return target.sendMessage(jid, content, options);
            }
            return bot.sendMessage(jid, content, options);
          };
        }
        const value = Reflect.get(target, property, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    context.sendMessage = bot.sendMessage.bind(bot);
    for (const method of [
      'groupMetadata',
      'groupParticipantsUpdate',
      'presenceSubscribe',
      'readMessages',
      'relayMessage',
      'copyNForward',
      'forwardMessage',
      'updateProfilePicture',
      'updateProfileName',
      'updateProfileStatus',
      'removeProfilePicture',
      'reportContact',
      'onWhatsApp',
      'getStatus',
      'sendReceipt',
      'sendInteractiveContactCard',
    ]) {
      if (typeof socket?.[method] === 'function') context[method] = socket[method].bind(socket);
    }
    return context;
  }

  async _reportErrorToOwner(err, m, cmdName, args) {
    try {
      const now = Date.now();
      if (this._lastErrorReportAt && now - this._lastErrorReportAt < 5 * 60 * 1000) {
        return;
      }
      this._lastErrorReportAt = now;

      const ownerRaw = (typeof this.bot.config.owner === 'object')
        ? (this.bot.config.owner.number || '')
        : (this.bot.config.owner || '');
      const ownerDigits = String(ownerRaw).replace(/[^0-9]/g, '');
      if (!ownerDigits) return;
      const ownerJid = ownerDigits + '@s.whatsapp.net';

      if (m.chat === ownerJid && !m.isGroup) return;

      const senderNum = (m.sender || '').split('@')[0];
      const pushName = m.pushName || 'Unknown';
      const chatLabel = m.isGroup ? `${m.chat} (Group)` : `${m.chat} (DM)`;
      const timeStr = new Date().toLocaleString('en-US', {
        timeZone: tz.get(),
      });
      const stack = (err?.stack || err?.message || String(err)).slice(0, 3500);
      const commandLine = args && args.length ? `${cmdName} ${args.join(' ')}` : (cmdName || 'unknown');

      const rawName = String(this.bot.config?.botName || 'ASTRALENA AI').trim();
      const isDefaultName = /^astralena[\s-]?ai\b/i.test(rawName) || /^astralena\b/i.test(rawName);
      const errorTitle = isDefaultName ? 'ASTRALENA' : rawName.toUpperCase();

      const text =
        `*—͟͟͞͞❑ ${errorTitle} ERROR!*\n\n` +
        `*Command:* ${commandLine}\n` +
        `*User:* @${senderNum} (${pushName})\n` +
        `*Chat:* ${chatLabel}\n` +
        `*Time:* ${timeStr}\n\n` +
        `*Error:*\n\`\`\`${stack}\`\`\``;

      await this.bot.sock.sendMessage(ownerJid, {
        text,
        mentions: [m.sender].filter(Boolean),
      }).catch(() => {});
    } catch {
    }
  }

  async _run(command, m, args, cmdName) {
    global.astralenaStats = global.astralenaStats || { messages: 0, commands: 0 };
    global.astralenaStats.commands++;

    const commandMessage = Object.create(m);
    const originalReply = typeof m.reply === 'function'
      ? m.reply.bind(m)
      : (text, opts = {}) => this.bot.sendMessage(m.chat, { text: String(text), ...opts }, m.key ? { quoted: m } : {});
    commandMessage.reply = (text, ...rest) => originalReply(this._cleanCommandReply(text), ...rest);
    return command.execute(this._commandContext(), commandMessage, this._argv(commandMessage, args), cmdName);
  }

  _isSystemJid(jid) {
    if (!jid) return false;
    return jid.endsWith('@broadcast') && jid !== 'status@broadcast'
      || jid.endsWith('@newsletter')
      || jid === '0@s.whatsapp.net';
  }

  async handle(msg) {
    try {
      if (require("./statusReactDebug").isDebugMessage(this.bot, msg)) return;
      const m = this.smsg(msg);
      if (!m) return;

      global.astralenaStats = global.astralenaStats || { messages: 0, commands: 0 };
      global.astralenaStats.messages++;

      const jid = m.chat;
      const sender = m.sender;
      const text = m.text || "";

      if (this._isSystemJid(jid)) return;

      if (!msg.key.fromMe) {
        let bugHandled = false;
        try { bugHandled = await this.bot.antiSystems?.checkBug(m); } catch {}
        if (bugHandled) return;
      }

      if (m.isGroup) {
        const activityJid = m.sender || msg.key?.participantPn || msg.key?.participant;
        if (activityJid) {
          try { require('./activityStore').recordActivity(jid, activityJid); } catch {}
        }
      }

      const presenceConfig = this.bot.config;
      if (!msg.key.fromMe && jid && this.bot.sock?.sendPresenceUpdate) {
        if (presenceConfig.autoRecordTyping) {
          await this.bot.sock.sendPresenceUpdate('recording', jid).catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, 350));
          await this.bot.sock.sendPresenceUpdate('composing', jid).catch(() => {});
        } else if (presenceConfig.autoTyping) {
          await this.bot.sock.sendPresenceUpdate('composing', jid).catch(() => {});
        } else if (presenceConfig.autoRecording) {
          await this.bot.sock.sendPresenceUpdate('recording', jid).catch(() => {});
        }
      }

      if (jid === "status@broadcast") {
        await this._handleStatusMention(m);
        return;
      }

      if (autoReadAllows(this.bot.config, jid) && !msg.key.fromMe) {
        await this.bot.sock.readMessages([msg.key]).catch(() => {});
      }

      const isOwner = this.bot.permission.isOwner(sender);

      if (m.isGroup) {
        try {
          const fs = require("fs-extra");
          let _botToggle = {};
          try {
            _botToggle = JSON.parse(
              fs.readFileSync("./database/botToggle.json", "utf8"),
            );
          } catch {}
          if (_botToggle[jid]?.enabled === false) {
            const _prefixEsc = this.bot.prefix.replace(
              /[.*+?^${}()|[\]\\]/g,
              "\\$&",
            );
            const _botOnRe = new RegExp(
              `^${_prefixEsc}(?:bot|botswitch|gcbot)\\s+on\\b`,
              "i",
            );
            if (!_botOnRe.test(text.trim())) return;
          }
        } catch {}
      }

      if (!msg.key.fromMe) {
        try { require('./autoVV').handleAutoVV(this.bot, m, msg).catch(() => {}); } catch {}
      }

      const _msgId = m.key?.id;
      if (_msgId) {
        if (!this._processedIds) this._processedIds = new Set();
        if (this._processedIds.has(_msgId)) return;
        this._processedIds.add(_msgId);
        this._startDedupSweep();
      }


      await this.bot.afkSystem.checkAFK(m).catch(() => {});

      if (m.isGroup && !m.key.fromMe && !isOwner) {
        try {
          const muteStore = require('./muteStore');
          const candidates = [
            sender,
            m.sender,
            m._participantRaw,
            m.key?.participant,
            m.key?.participantAlt,
            m.key?.remoteJidAlt,
          ].filter(Boolean);
          const muteEntry = muteStore.findMute(candidates, jid);
          const isSticker = m.type === 'stickerMessage' ||
            Boolean(m.msg?.fileSha256 && (m.msg?.mimetype || '').includes('webp'));
          if (muteEntry && (!muteEntry.stickersOnly || isSticker)) {
            await this.bot.sock.sendMessage(jid, { delete: m.key }).catch(() => {});
            return;
          }
        } catch {}
      }

      if (m.isGroup) {
        const isPrivileged =
          isOwner ||
          this.bot.permission.isMod(sender, m._participantRaw) ||
          this.bot.permission.isSudo(sender, m._participantRaw);
        if (!isPrivileged) {
          let blocked = false;
          try {
            blocked = await this.bot.antiSystems.checkAll(m);
          } catch (err) {
            blocked = false;
          }
          if (blocked) return;
        }
      }

      if (!m.key.fromMe && !isOwner) {
        try {
          const _banCandidates = [
            sender,
            m.sender,
            m._participantRaw,
            m.key?.participant,
            m.key?.participantAlt,
            m.isGroup ? null : m.key?.remoteJid,
            m.isGroup ? null : m.key?.remoteJidAlt,
          ].filter(Boolean);
          if (
            require("./banStore").isBanned(_banCandidates) &&
            !this.bot.permission.isMod(sender, m._participantRaw)
          ) {
            return;
          }
        } catch {}
      }

      if (m.isGroup && this.bot._foldgcPending?.has(jid)) {
        try {
          const _fg = this.bot.commandHandler.getCommand("foldgc");
          if (_fg?.confirmIfPending && (await _fg.confirmIfPending(this.bot, m, text))) return;
        } catch (e) {
          console.error("[foldgc-confirm]", e.message);
        }
      }

      if (!m.fromMe && !m.key?.fromMe) {
        try {
          const mentionMod = require("../commands/owner/mention.js");
          const mentionCfg = mentionMod.mentionConfig;
          if (mentionCfg?.active) {
            const ownerNum = this.bot.permission._phone(
              this.bot.config.owner.number,
            );
            const rawMsg = msg.message || {};
            const ctxInfo =
              rawMsg.extendedTextMessage?.contextInfo ||
              rawMsg.imageMessage?.contextInfo ||
              rawMsg.videoMessage?.contextInfo ||
              {};
            const allMentions = [
              ...(ctxInfo.mentionedJid || []),
              ...(rawMsg.conversation?.match(/@\d+/g) || []).map((tag) =>
                `${tag.slice(1)}@s.whatsapp.net`,
              ),
              ...(m.mentions || []),
              ...(m.msg?.contextInfo?.mentionedJid || []),
            ];
            const ownerJid = ownerNum + "@s.whatsapp.net";
            const _normLid = (j) =>
              (j || "")
                .replace(/:[0-9]+@/, "@")
                .toLowerCase()
                .trim();
            let _ownerLid = "";
            try {
              _ownerLid =
                (await this.bot.sock.signalRepository?.lidMapping?.getLIDForPN(
                  ownerJid,
                )) || "";
            } catch {}
            const _matchOwner = (j) => {
              if (!j) return false;
              if (_ownerLid && _normLid(j) === _normLid(_ownerLid)) return true;
              const phone = j
                .replace(/:[0-9]+@/, "@")
                .split("@")[0]
                .replace(/[^0-9]/g, "");
              return (
                phone &&
                (phone === ownerNum ||
                  phone.endsWith(ownerNum) ||
                  ownerNum.endsWith(phone))
              );
            };
            const isMentioned = allMentions.some(_matchOwner);
            const repliedParticipant =
              ctxInfo.participant || m.contextInfo?.participant || "";
            const isReplyToOwner = _matchOwner(repliedParticipant);
            if (mentionCfg.active && isMentioned && !isReplyToOwner && !_matchOwner(sender)) {
              if (mentionCfg.action === "react" && mentionCfg.emoji) {
                await this.bot.sock
                  .sendMessage(jid, {
                    react: { text: mentionCfg.emoji, key: m.key },
                  })
                  .catch(() => {});
              } else if (mentionCfg.action === "sreact") {
                try {
                  await require("../commands/owner/sreact.js")
                    .sendStickerReaction(this.bot.sock, jid, m.key, mentionCfg.sreactCount || 1)
                    .catch((e) => console.error("[MENTION SREACT]", e.message));
                } catch {}
              } else if (mentionCfg.action === "sticker") {
                try {
                  const stickerBuf = await require("fs").promises.readFile(mentionMod.STICKER_FILE);
                  await this.bot.sock
                    .sendMessage(jid, { sticker: stickerBuf }, { quoted: msg })
                    .catch(() => {});
                } catch {}
              } else if (mentionCfg.action === "audio") {
                try {
                  const audioBuf = await require("fs").promises.readFile(mentionMod.AUDIO_FILE);
                  await this.bot.sock
                    .sendMessage(
                      jid,
                      {
                        audio: audioBuf,
                        mimetype: mentionCfg.audioMime || "audio/mpeg",
                        ptt: !!mentionCfg.audioPtt,
                      },
                      { quoted: msg },
                    )
                    .catch(() => {});
                } catch {}
              } else if (mentionCfg.action === "saudio" && mentionCfg.saudioSticker && mentionCfg.saudioAudio) {
                await mentionMod
                  .sendMentionSaudio(this.bot.sock, jid, { quoted: msg })
                  .catch((e) => console.error("[MENTION SAUDIO]", e.message));
              } else if (mentionCfg.action === "text" && mentionCfg.text) {
                const cardSender = this.bot.sock.sendInteractiveContactCard;
                if (typeof cardSender === "function") {
                  const time = new Intl.DateTimeFormat("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: tz.get(),
                  }).format(new Date());
                  const brand = "ASTRALENA AI";
                  const gap = " ".repeat(Math.max(1, 34 - [...time].length - [...brand].length));
                  try {
                    await cardSender.call(this.bot.sock, jid, {
                      title: `${time}${gap}${brand}`,
                      body: mentionCfg.text,
                      footer: CAPTION,
                      buttonName: "inapp_signup",
                      buttonParams: { command: "mention", status: "completed" },
                    }, { quoted: msg });
                  } catch (cardError) {
                    console.error("[MENTION TEXT CARD]", cardError?.message || cardError);
                    await this.bot.sock
                      .sendMessage(jid, { text: mentionCfg.text }, { quoted: msg })
                      .catch(() => {});
                  }
                } else {
                  await this.bot.sock
                    .sendMessage(jid, { text: mentionCfg.text }, { quoted: msg })
                    .catch(() => {});
                }
              }
            }
          }
        } catch {}
      }

      const _mode = (this.bot.config.mode || "public").toLowerCase();
      if (_mode === "private") {
        const allowed =
          isOwner ||
          this.bot.permission.isSudo(sender, m._participantRaw) ||
          this.bot.permission.isMod(sender, m._participantRaw);
        if (!allowed) {
          let _permitted = false;
          try { _permitted = require("./permit").isTextPermitted(this.bot, text); } catch {}
          if (!_permitted) {
            if (!m.key.fromMe && !text.startsWith(this.bot.prefix)) {
              try {
                await require("./ai/chatbot").handle(
                  this.bot,
                  m,
                  text.trim(),
                  this._chatbotHelpers(),
                );
              } catch (e) {
                console.error("[CHATBOT-AI]", e.message);
              }
            }
            return;
          }
        }
      }

      if (text.trim().startsWith('$')) {
        const _evalCmd = this.bot.commandHandler.getCommand('$');
        if (_evalCmd && (isOwner || m.key.fromMe || this.bot.permission.isMod(sender, m._participantRaw))) {
          const _evalArgs = text.trim().slice(1).trim().split(/ +/).filter(Boolean);
          try {
            await this._run(_evalCmd, m, _evalArgs, '$');
          } catch (err) {
            console.error("Command error:", err);
            this._reportErrorToOwner(err, m, '$', _evalArgs).catch(() => {});
            await m.reply(`Error: ${err.message}`);
          }
          return;
        }
        if (_evalCmd) return;
      }


      if (!m.key.fromMe && (!text || !text.startsWith(this.bot.prefix))) {
        await this._handleAutoReply(m, text || "");
      }

      const arCfg = this.bot.config.autoReact;
      if (arCfg?.enabled && !m.key.fromMe) {
        await this.bot.sock
          .sendMessage(jid, {
            react: { text: arCfg.emoji || "❤️", key: m.key },
          })
          .catch(() => {});
      }

      try {
        const arCfg = this.bot.config.autoReact;
        if (arCfg?.enabled && !m.key.fromMe && text) {
          let emoji = arCfg.emoji || "❤️";
          try {
            const fs = require("fs-extra");
            const arDb = JSON.parse(
              fs.readFileSync("./database/autoreact.json", "utf8"),
            );
            if (arDb.enabled && arDb.emojis?.length) {
              emoji =
                arDb.emojis[Math.floor(Math.random() * arDb.emojis.length)];
            }
          } catch {}
          await this.bot.sock
            .sendMessage(jid, { react: { text: emoji, key: m.key } })
            .catch(() => {});
        }
      } catch {}

      if (m.type === "stickerMessage" && m.msg?.fileSha256) {
        if (await this._handleStickerCommand(m)) return;
      }

      try {
        if (!text.startsWith(this.bot.prefix) && text.trim()) {
          const _seFs = require("fs-extra");
          const _sePath = "./database/setemoji.json";
          const _seDb = _seFs.existsSync(_sePath)
            ? JSON.parse(_seFs.readFileSync(_sePath, "utf8"))
            : {};
          const _emoji = text.trim();
          if (_seDb[_emoji]) {
            const _eParts = _seDb[_emoji].trim().split(/\s+/);
            const _eCmd = this.bot.commandHandler.getCommand(
              _eParts[0].toLowerCase(),
            );
            if (_eCmd) {
              await this._run(
                _eCmd,
                m,
                _eParts.slice(1),
                _eParts[0].toLowerCase(),
              );
              return;
            }
          }
        }
      } catch {}

      {
        const _replyText = (() => {
          const _quoted = m?.quoted?.message || m?.msg?.contextInfo?.quotedMessage || m?.message?.extendedTextMessage?.contextInfo?.quotedMessage || {};
          const _candidates = [
            _quoted?.conversation,
            _quoted?.text,
            _quoted?.caption,
            _quoted?.extendedTextMessage?.conversation,
            _quoted?.extendedTextMessage?.text,
            _quoted?.imageMessage?.caption,
            _quoted?.videoMessage?.caption,
            _quoted?.documentMessage?.caption,
          ];
          const _picked = _candidates.find(value => typeof value === 'string' && value.trim());
          return String(_picked || '').trim();
        })();
        const _wordchainText = text.trim() || _replyText;
        const _wordchainFirst = _wordchainText.split(/ +/)[0]?.toLowerCase();
        const _wordchainCommand = this.bot.commandHandler.getCommand('wordchain');
        const _wordchainBareTrigger = _wordchainCommand && _wordchainText && !_wordchainText.includes(' ') &&
          Array.isArray(_wordchainCommand.bareTriggers) &&
          _wordchainCommand.bareTriggers.some(trigger => String(trigger).toLowerCase() === _wordchainFirst) &&
          typeof _wordchainCommand.shouldHandleBare === 'function' &&
          _wordchainCommand.shouldHandleBare(m);
        const _wordchainBareMove = _wordchainCommand && _wordchainText && !_wordchainText.includes(' ') &&
          _wordchainCommand.acceptsBareInput === true &&
          typeof _wordchainCommand.shouldHandleBare === 'function' &&
          _wordchainCommand.shouldHandleBare(m);

        if ((_wordchainBareTrigger || _wordchainBareMove) && m.isGroup) {
          try {
            const bareArgs = _wordchainBareMove ? [_wordchainText.toLowerCase()] : [];
            await this._run(_wordchainCommand, m, bareArgs, _wordchainBareMove ? 'wordchain' : _wordchainFirst);
          } catch (err) {
            console.error("Command error:", err);
            this._reportErrorToOwner(err, m, 'wordchain', [_wordchainText]).catch(() => {});
            await m.reply(`Error: ${err.message}`);
          }
          return;
        }
      }

      const _isChatbotMediaType = [
        "stickerMessage",
        "imageMessage",
        "videoMessage",
        "audioMessage",
      ].includes(m.type);
      if (
        !m.key.fromMe &&
        (text.trim() || _isChatbotMediaType) &&
        !text.startsWith(this.bot.prefix)
      ) {
        try {
          const handled = await require("./ai/chatbot").handle(
            this.bot,
            m,
            text.trim(),
            this._chatbotHelpers(),
          );
          if (handled) return;
        } catch (e) {
          console.error("[CHATBOT-AI]", e.message);
        }
      }

      if (text.startsWith("#") && text.length > 1) {
        const name = text.slice(1).trim().toLowerCase();
        let db = {};
        try {
          db = JSON.parse(fs.readFileSync("./database/notes.json", "utf8"));
        } catch {}
        const note = db[jid]?.[name];
        if (note) {
          await this.bot.sendMessage(jid, {
            text: `📌 *${name.toUpperCase()}*\n\n${note.text}`,
          });
          return;
        }
      }


      {
        const _npParts = text.trim().split(/ +/);
        const _npFirst = (_npParts[0] || '').toLowerCase();
        const _npCmd = _npFirst ? this.bot.commandHandler.getCommand(_npFirst) : null;

        if (_npCmd && _npCmd.noPrefix === true) {
          const _npArgs = _npParts.slice(1);

          const isMod = this.bot.permission.isMod(sender, m._participantRaw);
          const isSudo = this.bot.permission.isSudo(sender, m._participantRaw);
          const isAdmin = m.isGroup
            ? await this.bot.permission.isAdmin(jid, sender, m._participantRaw)
            : false;

          if (_npCmd.groupOnly && !m.isGroup) {
            return await m.reply("This command only works in groups!");
          }
          if (_npCmd.ownerOnly && !isOwner && !isMod) {
            return await m.reply("Owner only command");
          }
          if (_npCmd.sudoOnly && !isOwner && !isMod && !isSudo) {
            return await m.reply("Owner or sudo only command");
          }
          if (_npCmd.adminOnly && !isAdmin) {
            return await m.reply("Admin only command!");
          }

          try {
            await this._run(_npCmd, m, _npArgs, _npFirst);
          } catch (err) {
            console.error("Command error:", err);
            this._reportErrorToOwner(err, m, _npFirst, _npArgs).catch(() => {});
            await m.reply(`Error: ${err.message}`);
          }
          return;
        }
      }

      {
        const _bareParts = text.trim().split(/ +/);
        const _bareFirst = (_bareParts[0] || '').toLowerCase();
        const _bareCommand = _bareFirst
          ? [...this.bot.commands.values()].find(command =>
              Array.isArray(command.bareTriggers) &&
              command.bareTriggers.some(trigger => String(trigger).toLowerCase() === _bareFirst) &&
              (typeof command.shouldHandleBare !== 'function' || command.shouldHandleBare(m)))
          : null;

        if (_bareCommand && _bareParts.length === 1) {
          if (_bareCommand.groupOnly && !m.isGroup) return;
          try {
            await this._run(_bareCommand, m, [], _bareFirst);
          } catch (err) {
            console.error("Command error:", err);
            this._reportErrorToOwner(err, m, _bareFirst, []).catch(() => {});
            await m.reply(`Error: ${err.message}`);
          }
          return;
        }
      }

      {
        const _bareInput = text.trim();
        const _bareInputCommand = _bareInput && !/\s/.test(_bareInput)
          ? [...this.bot.commands.values()].find(command =>
              command.acceptsBareInput === true &&
              typeof command.shouldHandleBare === 'function' &&
              command.shouldHandleBare(m))
          : null;

        if (_bareInputCommand) {
          try {
            await this._run(_bareInputCommand, m, [_bareInput.toLowerCase()], _bareInputCommand.name);
          } catch (err) {
            console.error("Command error:", err);
            this._reportErrorToOwner(err, m, _bareInputCommand.name, [_bareInput]).catch(() => {});
            await m.reply(`Error: ${err.message}`);
          }
          return;
        }
      }

      const _rawPrefix = this.bot.config.prefix ?? this.bot.prefix ?? '.';
      const _isNoPrefix = !_rawPrefix || String(_rawPrefix).toLowerCase() === 'null';

      let _cmdText, commandName, args;

      if (_isNoPrefix) {
        const _parts = text.trim().split(/ +/);
        const _firstWord = (_parts[0] || '').toLowerCase();
        const _isPermitAlias = _firstWord === 'clear' && /^permits?$/i.test(_parts[1] || '');
        if (!_isPermitAlias && !this.bot.commandHandler.getCommand(_firstWord)) return;
        args        = _parts.slice(1);
        commandName = _firstWord;
      } else {
        if (!text.startsWith(this.bot.prefix)) return;
        _cmdText    = text.slice(this.bot.prefix.length).trim();
        args        = _cmdText.split(/ +/);
        commandName = args.shift().toLowerCase();
      }

      if ((commandName === 'list' || commandName === 'clear') && /^permits?$/i.test(args[0] || '')) {
        if (isOwner || m.key?.fromMe || this.bot.permission.isMod(sender, m._participantRaw)) {
          args = [commandName, ...args.slice(1)];
          commandName = 'permit';
        }
      }

      if (commandName === 'list' && /^bans?$/i.test(args[0] || '')) {
        if (isOwner || m.key?.fromMe || this.bot.permission.isMod(sender, m._participantRaw)) {
          args = ['list'];
          commandName = 'ban';
        }
      }

      const command = this.bot.commandHandler.getCommand(commandName);

      if (!command || command.noPrefix === true) return;

      const isMod = this.bot.permission.isMod(sender, m._participantRaw);
      const isSudo = this.bot.permission.isSudo(sender, m._participantRaw);
      const isAdmin = m.isGroup
        ? await this.bot.permission.isAdmin(jid, sender, m._participantRaw)
        : false;

      if (command.groupOnly && !m.isGroup) {
        return await m.reply("This command only works in groups!");
      }
      if (command.ownerOnly && !isOwner && !isMod) {
        return await m.reply("Owner only command");
      }
      if (command.sudoOnly && !isOwner && !isMod && !isSudo) {
        return await m.reply("Owner or sudo only command");
      }
      if (command.adminOnly && !isAdmin) {
        return await m.reply("Admin only command!");
      }

      try {
        await this._run(command, m, args, commandName);
      } catch (err) {
        console.error("Command error:", err);
        this._reportErrorToOwner(err, m, commandName, args).catch(() => {});
        await m.reply(`Error: ${err.message}`);
      }
    } catch (err) {
      console.error("Message handler error:", err);
    }
  }

  async _getBotIdentityCandidates(jid) {
    this._botIdCache = this._botIdCache || new Map();
    const cached = this._botIdCache.get(jid);
    if (cached && Date.now() < cached.expires) return cached.candidates;

    const _digits = (j) =>
      (j || "")
        .replace(/:[0-9]+@/, "@")
        .split("@")[0]
        .replace(/[^0-9]/g, "");
    const candidates = new Set();
    [this.bot.sock.user?.id, this.bot.sock.user?.lid].forEach((j) => {
      const d = _digits(j);
      if (d) candidates.add(d);
    });

    try {
      const meta = await require("./groupMetaCache").get(this.bot, jid);
      const me = meta.participants.find((p) => {
        const cands = [p.id, p.lid, p.jid, p.phoneNumber]
          .map(_digits)
          .filter(Boolean);
        return cands.some((c) => candidates.has(c));
      });
      if (me) {
        [me.id, me.lid, me.jid, me.phoneNumber].forEach((j) => {
          const d = _digits(j);
          if (d) candidates.add(d);
        });
      }
    } catch (e) {
    }

    this._botIdCache.set(jid, {
      candidates,
      expires: Date.now() + 10 * 60 * 1000,
    });
    const MAX_BOT_ID_CACHE = 1000;
    if (this._botIdCache.size > MAX_BOT_ID_CACHE) {
      const entries = [...this._botIdCache.entries()].sort((a, b) => a[1].expires - b[1].expires);
      const toRemove = entries.slice(0, entries.length - MAX_BOT_ID_CACHE);
      for (const [key] of toRemove) this._botIdCache.delete(key);
    }
    return candidates;
  }

  _chatbotHelpers() {
    return {
      botIdentity: (jid) => this._getBotIdentityCandidates(jid),
      groupName: async (jid) => {
        const meta = await require("./groupMetaCache").get(this.bot, jid);
        return meta?.subject || null;
      },
    };
  }

  async _handleAutoReply(m, text) {
    try {
      let db = {};
      try {
        db = JSON.parse(fs.readFileSync("./database/autoreply.json", "utf8"));
      } catch {}

      const areplyNum = this.bot.config.AREPLY_NUMBER;
      if (areplyNum && (m.mentions || []).length > 0) {
        const cleanNum = areplyNum.replace(/[^0-9]/g, "");
        const cleanTarget = cleanNum + "@s.whatsapp.net";
        const tagged = (m.mentions || []).some((jid) => {
          const stripped = jid.replace(/:[0-9]+@/, "@");
          return (
            stripped === cleanTarget || stripped.startsWith(cleanNum + "@")
          );
        });
        if (tagged) {
          let replyText =
            this.bot.config.AREPLY_MSG ||
            (db.rules?.length ? db.rules[0].reply : null);
          if (!replyText) return;
          if (db.mode === "emoji") {
            const pool = db.emojis?.length
              ? db.emojis
              : ["😊", "👍", "🔥", "❤", "✨"];
            replyText += " " + pool[Math.floor(Math.random() * pool.length)];
          }
          await this.bot.sendMessage(
            m.chat,
            { text: replyText, mentions: [cleanTarget] },
            { quoted: { key: m.key, message: m.message } },
          );
          return;
        }
      }

      if (!db.enabled) return;
      const lower = text.toLowerCase();
      const match = db.rules.find((r) =>
        lower.includes(r.trigger.toLowerCase()),
      );
      if (!match) return;

      let replyText = match.reply;
      if (db.mode === "emoji") {
        const pool = db.emojis?.length
          ? db.emojis
          : ["😊", "👍", "🔥", "❤", "✨"];
        replyText += " " + pool[Math.floor(Math.random() * pool.length)];
      }

      await this.bot.sendMessage(
        m.chat,
        { text: replyText },
        { quoted: { key: m.key, message: m.message } },
      );
    } catch (err) {
      console.error("AutoReply error:", err.message);
    }
  }

  async _handleStatusMention(m) {
    try {
      const cfg = this.bot.config.antiGroupMention;
      if (!cfg?.enabled) return;
      const statusMentions = m.msg?.contextInfo?.mentionedJid || [];
      if (!statusMentions.length) return;
      const dbPath = "./database/antigroupmention.json";
      let db = {};
      try {
        db = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      } catch {}
      for (const jid of statusMentions) {
        if (jid.endsWith("@g.us") && db[jid]?.enabled) {
          const statusDbPath = "./database/statusmention.json";
          let statusDb = {};
          try {
            statusDb = JSON.parse(fs.readFileSync(statusDbPath, "utf8"));
          } catch {}
          if (!statusDb[jid]) statusDb[jid] = [];
          statusDb[jid].push({
            statusJid: m.key.remoteJid,
            sender: m.sender,
            time: Date.now(),
          });
          fs.writeFileSync(statusDbPath, JSON.stringify(statusDb, null, 2));
        }
      }
    } catch (err) {
      console.error("Status mention handler error:", err);
    }
  }

  async _handleStickerCommand(m) {
    try {
      const sha = m.msg.fileSha256;
      const raw = Buffer.isBuffer(sha) || sha instanceof Uint8Array
        ? Buffer.from(sha)
        : typeof sha === 'string'
          ? Buffer.from(sha, 'base64')
          : null;
      if (!raw?.length) return false;
      const idHex = raw.toString('hex');
      const idB64 = raw.toString('base64');
      let db = {};
      try {
        db = JSON.parse(fs.readFileSync(STICKER_COMMANDS_DB, "utf8"));
      } catch {}
      const entry = db[idHex] || db[idB64];
      if (!entry) return false;

      if (entry.type === "note") {
        let notesDb = {};
        try {
          notesDb = JSON.parse(
            fs.readFileSync("./database/notes.json", "utf8"),
          );
        } catch {}
        const chatId = entry.chat || m.chat;
        const note = notesDb[chatId]?.[entry.noteName];
        if (!note) {
          await this.bot.sendMessage(m.chat, {
            text: `Note "${entry.noteName}" no longer exists.`,
          });
          return true;
        }
        await this.bot.sendMessage(m.chat, {
          text: `${entry.noteName.toUpperCase()}\n\n${note.text}`,
        });
        return true;
      }

      const cmd = this.bot.commandHandler.getCommand(entry.command);
      if (!cmd) return false;
      await this._run(cmd, m, [], entry.command);
      return true;
    } catch (err) {
      console.error("Sticker cmd error:", err);
      return true;
    }
  }

  smsg(msg) {
    if (!msg.message) return null;
    let m = {};
    m.message = msg.message;
    m.key = msg.key;
    m.chat = msg.key.remoteJidAlt || msg.key.remoteJid;
    m.fromMe = msg.key.fromMe;
    m.id = msg.key.id;
    m.isBot = m.id.startsWith("3EB0") && m.id.length === 22;
    m.isBaileys = m.isBot;
    m.isGroup = m.chat.endsWith("@g.us");

    if (msg.key.fromMe) {
      m.sender = (
        this.bot.sock.user?.id ||
        msg.key.remoteJidAlt ||
        msg.key.remoteJid
      ).replace(/:[0-9]+@/, "@");
    } else if (m.isGroup) {
      m.sender = (
        msg.key.participantAlt ||
        msg.key.participant ||
        msg.key.remoteJidAlt ||
        msg.key.remoteJid
      ).replace(/:[0-9]+@/, "@");
    } else {
      m.sender = (msg.key.remoteJidAlt || msg.key.remoteJid || "").replace(
        /:[0-9]+@/,
        "@",
      );
    }

    m.pushName = msg.pushName || "";
    m._raw = msg;
    m._participantRaw = msg.key.participant || "";

    const type = getContentType(msg.message);
    m.type = type;

    if (
      type === "viewOnceMessage" ||
      type === "viewOnceMessageV2" ||
      type === "viewOnceMessageV2Extension"
    ) {
      const innerMsg = msg.message[type]?.message || msg.message[type];
      const innerType = getContentType(innerMsg);
      m.msg = innerMsg?.[innerType];
      m.viewOnce = true;
      m.viewOnceType = innerType;
      m.viewOnceMsg = innerMsg;
      m.viewOnceRaw = msg;
    } else {
      m.msg = msg.message[type];
    }

    m.text =
      typeof m.msg === "string"
        ? m.msg
        : m.msg?.text ||
          m.msg?.caption ||
          m.msg?.conversation ||
          msg.message?.conversation ||
          msg.message?.extendedTextMessage?.text ||
          msg.message?.imageMessage?.caption ||
          msg.message?.videoMessage?.caption ||
          msg.message?.documentMessage?.caption ||
          "";

    const _rawMsg = msg.message || {};
    const _ctx =
      _rawMsg.extendedTextMessage?.contextInfo ||
      _rawMsg.imageMessage?.contextInfo ||
      _rawMsg.videoMessage?.contextInfo ||
      _rawMsg.documentMessage?.contextInfo ||
      _rawMsg.audioMessage?.contextInfo ||
      _rawMsg.stickerMessage?.contextInfo ||
      _rawMsg.buttonsMessage?.contextInfo ||
      (typeof m.msg === "object" ? m.msg?.contextInfo : null) ||
      {};
    m.mentions = _ctx.mentionedJid || [];
    m.contextInfo = _ctx;

    if (_ctx.quotedMessage && _ctx.stanzaId) {
      const quotedMessage = _ctx.quotedMessage;
      const quotedType = getContentType(quotedMessage);
      const quotedContent = quotedMessage[quotedType] || {};
      const quotedKey = {
        remoteJid: m.chat,
        id: _ctx.stanzaId,
        participant: _ctx.participant || m.chat,
        fromMe: false,
      };
      const quoted = {
        key: quotedKey,
        message: quotedMessage,
        msg: quotedContent,
        mtype: quotedType,
        type: quotedType.replace(/Message$/, '').toLowerCase(),
        mimetype: quotedContent.mimetype,
        fileName: quotedContent.fileName,
        caption: quotedContent.caption,
        text: quotedContent.conversation || quotedContent.text || quotedContent.caption || '',
        download: async () => {
          const mediaType = quotedType.replace(/Message$/, '').toLowerCase();
          const stream = await downloadContentFromMessage(quotedContent, mediaType);
          const chunks = [];
          for await (const chunk of stream) chunks.push(chunk);
          return Buffer.concat(chunks);
        },
      };
      m.quoted = quoted;
    }

    const bot = this.bot;

    m.reply = async (text, opts = {}, sendOptions = {}) => {
      return await bot.sendMessage(m.chat, { text, ...opts }, { quoted: msg, ...sendOptions });
    };

    return m;
  }
}

module.exports = MessageHandler;

'use strict';

const debugLog = require('./debugLog');

const STATUS_DEBUG_HEADER = '╭─「 STATUS REACT DEBUG 」';
const LAGOS_TZ = 'Africa/Lagos';
const MAX_TRACKED_IDS = 200;
const REPORT_DEDUP_TTL_MS = 2 * 60 * 1000;
const COMPANION_ECHO_WINDOW_MS = 15 * 1000;
const STATUS_MESSAGE_WRAPPERS = new Set([
  'deviceSentMessage',
  'documentWithCaptionMessage',
  'editedMessage',
  'ephemeralMessage',
  'groupMentionedMessage',
  'message',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
]);
const STATUS_NON_STORY_KEYS = new Set(['reactionMessage', 'protocolMessage']);

function isEnabled(bot) {
  return bot?.config?.statusReactDebug !== false;
}

function normalizeJid(jid) {
  if (!jid) return '';
  return String(jid)
    .replace(/:[0-9]+@/, '@')
    .toLowerCase()
    .trim();
}

function phoneDigits(jid) {
  if (!jid) return '';
  return String(jid)
    .replace(/:[0-9]+@/, '@')
    .split('@')[0]
    .replace(/[^0-9]/g, '');
}

function numbersMatch(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const ta = a.slice(-10);
  const tb = b.slice(-10);
  return ta.length >= 8 && tb.length >= 8 && ta === tb;
}

function getMainOwnerJid(bot) {
  const cfgOwner = bot?.config?.owner;
  let raw = '';

  if (Array.isArray(cfgOwner)) {
    raw = cfgOwner.find((item) => item && String(typeof item === 'object' ? (item.number || item.jid || '') : item).trim()) || '';
    if (raw && typeof raw === 'object') raw = raw.number || raw.jid || '';
  } else if (cfgOwner && typeof cfgOwner === 'object') {
    const inner = cfgOwner.number || cfgOwner.jid || '';
    raw = Array.isArray(inner)
      ? (inner.find((item) => item && String(item).trim()) || '')
      : inner;
  } else if (cfgOwner) {
    raw = cfgOwner;
  }

  let first = String(raw || '').split(',')[0].trim();
  if (!first) return null;

  if (first.endsWith('@s.whatsapp.net') || first.endsWith('@lid')) {
    return first.replace(/:[0-9]+@/, '@');
  }

  const digits = first.replace(/[^0-9]/g, '');
  return digits ? `${digits}@s.whatsapp.net` : null;
}

function getJidTypeLabel(jid) {
  if (!jid) return '';
  const lower = String(jid).toLowerCase();
  if (lower.endsWith('@lid')) return 'LID';
  if (lower.endsWith('@s.whatsapp.net')) return 'PN';
  if (lower === 'status@broadcast') return 'broadcast';
  return 'unknown';
}

function formatJidWithType(jid) {
  if (!jid) return 'none';
  const type = getJidTypeLabel(jid);
  return type ? `${jid} (${type})` : String(jid);
}

function _isPnJid(jid) {
  return Boolean(jid) && String(jid).toLowerCase().endsWith('@s.whatsapp.net');
}

function _isLidJid(jid) {
  return Boolean(jid) && String(jid).toLowerCase().endsWith('@lid');
}

async function resolveStatusTargetJid(bot, msg) {
  const key = msg?.key || {};
  const pnFields = [
    ['remoteJidAlt', key.remoteJidAlt],
    ['participantAlt', key.participantAlt],
    ['participantPn', key.participantPn],
    ['senderPn', key.senderPn],
    ['participant', key.participant],
  ];

  for (const [source, raw] of pnFields) {
    if (typeof raw === 'string' && _isPnJid(raw)) {
      const jid = normalizeJid(raw);
      return { jid, type: 'PN', isPn: true, isLid: false, source };
    }
  }

  const lidFields = [
    ['participant', key.participant],
    ['participantAlt', key.participantAlt],
    ['senderLid', key.senderLid],
    ['remoteJidAlt', key.remoteJidAlt],
  ].filter(([, raw]) => typeof raw === 'string' && _isLidJid(raw));

  const lidMapping = bot?.sock?.signalRepository?.lidMapping;
  if (lidMapping && typeof lidMapping.getPNForLID === 'function') {
    for (const [source, raw] of lidFields) {
      try {
        const mapped = await lidMapping.getPNForLID(raw);
        if (typeof mapped === 'string' && _isPnJid(mapped)) {
          const jid = normalizeJid(mapped);
          return { jid, type: 'PN', isPn: true, isLid: false, source: `lidMapping(${source})` };
        }
      } catch {}
    }
  }

  if (lidFields.length) {
    const [source, raw] = lidFields[0];
    const jid = normalizeJid(raw);
    return { jid, type: 'LID', isPn: false, isLid: true, source };
  }

  const fallback = [key.participant, key.remoteJidAlt, key.participantAlt]
    .find((v) => typeof v === 'string' && v && v !== 'status@broadcast');
  if (fallback) {
    const jid = normalizeJid(fallback);
    const type = getJidTypeLabel(jid);
    return { jid, type, isPn: _isPnJid(jid), isLid: _isLidJid(jid), source: 'fallback' };
  }

  return { jid: '', type: '', isPn: false, isLid: false, source: 'none' };
}

function isStatusInteractionMessage(message) {
  if (!message || typeof message !== 'object') return false;
  const queue = [message];
  const visited = new WeakSet();
  let inspected = 0;
  while (queue.length && inspected < 120) {
    const current = queue.shift();
    if (!current || typeof current !== 'object' || visited.has(current)) continue;
    visited.add(current);
    inspected++;
    for (const [field, value] of Object.entries(current)) {
      if (STATUS_NON_STORY_KEYS.has(field)) return true;
      if (STATUS_MESSAGE_WRAPPERS.has(field) && value && typeof value === 'object') {
        queue.push(value);
      }
    }
  }
  return false;
}

function markRealOwnerStatus(bot) {
  if (!bot) return;
  bot._lastRealOwnerStatusAt = Date.now();
}

function _getReportedIds(bot) {
  if (!bot) return null;
  if (!(bot._statusDebugReportedIds instanceof Map)) {
    bot._statusDebugReportedIds = new Map();
  }
  return bot._statusDebugReportedIds;
}

function markStatusReported(bot, messageId) {
  if (!bot || !messageId || messageId === 'unknown') return;
  const map = _getReportedIds(bot);
  const now = Date.now();
  map.set(messageId, now);
  if (map.size > MAX_TRACKED_IDS) {
    for (const [k, ts] of map) {
      if (now - ts > REPORT_DEDUP_TTL_MS || map.size > MAX_TRACKED_IDS) {
        map.delete(k);
      } else {
        break;
      }
    }
  }
}

function shouldSuppressDebugDm(bot, msg, info) {
  const messageId = info?.messageId || msg?.key?.id || '';
  const map = _getReportedIds(bot);
  const now = Date.now();

  if (messageId && messageId !== 'unknown' && map?.has(messageId)) {
    const prevAt = map.get(messageId);
    if (now - prevAt < REPORT_DEDUP_TTL_MS) {
      return { suppress: true, reason: `duplicate status id ${messageId}` };
    }
    map.delete(messageId);
  }

  if (
    msg?.key?.fromMe &&
    !msg?.key?.participant &&
    bot?._lastRealOwnerStatusAt &&
    now - bot._lastRealOwnerStatusAt < COMPANION_ECHO_WINDOW_MS
  ) {
    return {
      suppress: true,
      reason: 'companion fromMe status echo without participant after real owner status',
    };
  }

  return { suppress: false, reason: '' };
}

function formatLagosTimestamp(date = new Date()) {
  try {
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleString('en-GB', {
      timeZone: LAGOS_TZ,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }) + ' WAT';
  } catch {
    return new Date().toISOString();
  }
}

function formatError(err) {
  if (!err) return 'unknown error';
  const msg = String(err.message || err).trim();
  const code = err.output?.statusCode ?? err.statusCode ?? err.code;
  if (code !== undefined && !msg.includes(String(code))) {
    return `${msg} (code=${code})`;
  }
  return msg || debugLog.describeError(err);
}

async function resolveOwnerStatusMatch(bot, msg, ownerJid = getMainOwnerJid(bot)) {
  const key = msg?.key || {};
  const botIdNorm = normalizeJid(bot?.sock?.user?.id);
  const botLidNorm = normalizeJid(bot?.sock?.user?.lid);
  const ownerNorm = normalizeJid(ownerJid);
  const ownerDigits = phoneDigits(ownerJid);

  const candidates = [
    key.participant,
    key.participantAlt,
    key.participantPn,
    key.remoteJidAlt,
    key.remoteJid && key.remoteJid !== 'status@broadcast' ? key.remoteJid : null,
  ].filter(Boolean);

  const botCandidates = [botIdNorm, botLidNorm].filter(Boolean);
  const botDigitsList = [bot?.sock?.user?.id, bot?.sock?.user?.lid]
    .filter((j) => j && String(j).toLowerCase().endsWith('@s.whatsapp.net'))
    .map(phoneDigits)
    .filter(Boolean);

  let isSelf = Boolean(key.fromMe);
  if (!isSelf && botCandidates.length) {
    isSelf = candidates.some((c) => {
      const cNorm = normalizeJid(c);
      if (botCandidates.includes(cNorm)) return true;
      if (cNorm.endsWith('@s.whatsapp.net')) {
        const cDigits = phoneDigits(cNorm);
        return botDigitsList.some((bd) => numbersMatch(cDigits, bd));
      }
      return false;
    });
  }

  let isOwner = Boolean(key.fromMe);
  let matchedBy = key.fromMe ? 'fromMe' : '';

  if (!isOwner && ownerJid) {
    let ownerLidNorm = '';
    const lidMapping = bot?.sock?.signalRepository?.lidMapping;
    if (lidMapping && typeof lidMapping.getLIDForPN === 'function' && ownerNorm.endsWith('@s.whatsapp.net')) {
      try {
        const mapped = await lidMapping.getLIDForPN(ownerJid);
        if (mapped) ownerLidNorm = normalizeJid(mapped);
      } catch {}
    }

    for (const c of candidates) {
      const cNorm = normalizeJid(c);
      if (!cNorm) continue;

      if (cNorm === ownerNorm) {
        isOwner = true;
        matchedBy = `exact:${cNorm}`;
        break;
      }

      if (ownerLidNorm && cNorm === ownerLidNorm) {
        isOwner = true;
        matchedBy = `ownerLid:${cNorm}`;
        break;
      }

      if (cNorm.endsWith('@s.whatsapp.net') && ownerDigits && numbersMatch(phoneDigits(cNorm), ownerDigits)) {
        isOwner = true;
        matchedBy = `pn:${cNorm}`;
        break;
      }

      if (cNorm.endsWith('@lid') && lidMapping && typeof lidMapping.getPNForLID === 'function') {
        try {
          const pn = await lidMapping.getPNForLID(c);
          if (pn && ownerDigits && numbersMatch(phoneDigits(pn), ownerDigits)) {
            isOwner = true;
            matchedBy = `lid->pn:${pn}`;
            break;
          }
        } catch {}
      }
    }
  }

  // Fallback: if bot account itself matches the owner and status matches bot's LID/ID
  if (!isOwner && isSelf && ownerDigits) {
    const botIsOwner = botDigitsList.some((bd) => numbersMatch(bd, ownerDigits));
    if (botIsOwner) {
      isOwner = true;
      matchedBy = 'self=owner';
    }
  }

  return { isOwner, isSelf, matchedBy, ownerJid };
}

function formatReport(info) {
  const resultLabel = info.reacted ? 'REACTED ✅' : 'FAILED ❌';
  const lines = [
    STATUS_DEBUG_HEADER,
    `│ Result: ${resultLabel}`,
    `│ Reason: ${info.reason || (info.reacted ? 'reacted successfully' : 'unknown')}`,
    `│ Status Detected: ${info.statusDetected ? 'yes' : 'no'}`,
    `│ Message ID: ${info.messageId || 'unknown'}`,
    `│ Participant: ${info.participant && info.participant !== 'none' ? formatJidWithType(info.participant) : 'none'}`,
  ];

  if (info.participantAlt) {
    lines.push(`│ ParticipantAlt: ${formatJidWithType(info.participantAlt)}`);
  }
  if (info.remoteJidAlt) {
    lines.push(`│ remoteJidAlt: ${formatJidWithType(info.remoteJidAlt)}`);
  }
  if (!info.participantAlt && !info.remoteJidAlt) {
    lines.push(`│ Alt JIDs: none`);
  }

  lines.push(`│ Final JID Used: ${info.finalJidUsed ? formatJidWithType(info.finalJidUsed) : 'none'}`);
  if (info.finalJidSource) {
    lines.push(`│ JID Source: ${info.finalJidSource}`);
  }
  lines.push(`│ Viewed: ${info.viewedText || 'skipped'}`);
  lines.push(`│ Reaction: ${info.emoji || 'none'}`);
  lines.push(`│ Send Call: ${info.sendCallText || 'skipped'}`);

  if (info.reactionKeySent) {
    const rk = info.reactionKeySent;
    lines.push(
      `│ Reaction Key: remoteJid=${rk.remoteJid} | id=${rk.id} | participant=${rk.participant ? formatJidWithType(rk.participant) : 'none'} | fromMe=${Boolean(rk.fromMe)}`
    );
  } else {
    lines.push(`│ Reaction Key: not sent`);
  }

  if (Array.isArray(info.statusJidListSent)) {
    const formattedList = info.statusJidListSent.map((j) => formatJidWithType(j)).join(', ');
    lines.push(`│ statusJidList: [${formattedList}]`);
  } else {
    lines.push(`│ statusJidList: ${info.statusJidListText || 'not included'}`);
  }

  if (info.addressingMode) {
    lines.push(`│ Addressing Mode: ${info.addressingMode}`);
  }

  lines.push(`│ Time: ${info.elapsedMs ?? 0}ms (${info.timestamp || formatLagosTimestamp()})`);
  lines.push('╰────────────────────');

  return lines.join('\n');
}

function _getTrackedIds(bot) {
  if (!bot) return null;
  if (!(bot._statusDebugSentIds instanceof Set)) {
    bot._statusDebugSentIds = new Set();
  }
  return bot._statusDebugSentIds;
}

function trackSentId(bot, id) {
  if (!bot || !id) return;
  const set = _getTrackedIds(bot);
  set.add(id);
  if (set.size > MAX_TRACKED_IDS) {
    set.delete(set.values().next().value);
  }
}

function isTrackedId(bot, id) {
  if (!bot || !id || !(bot._statusDebugSentIds instanceof Set)) return false;
  return bot._statusDebugSentIds.has(id);
}

function _extractText(message) {
  if (!message || typeof message !== 'object') return '';
  if (message.ephemeralMessage?.message) return _extractText(message.ephemeralMessage.message);
  if (message.viewOnceMessage?.message) return _extractText(message.viewOnceMessage.message);
  if (message.viewOnceMessageV2?.message) return _extractText(message.viewOnceMessageV2.message);
  if (typeof message.conversation === 'string') return message.conversation;
  if (typeof message.extendedTextMessage?.text === 'string') return message.extendedTextMessage.text;
  return '';
}

function isDebugMessage(bot, msg) {
  if (!msg) return false;
  const id = msg.key?.id;
  if (id && isTrackedId(bot, id)) return true;
  if (msg.key?.fromMe) {
    const text = _extractText(msg.message);
    if (text && text.startsWith(STATUS_DEBUG_HEADER)) return true;
  }
  return false;
}

async function sendOwnerDebugReport(bot, ownerJid, info, sendFn) {
  if (!isEnabled(bot)) return false;
  const targetJid = ownerJid || getMainOwnerJid(bot);
  if (!targetJid) {
    console.error('[DEBUG-STATUS] owner debug DM failed: no owner JID configured in config.json');
    return false;
  }

  const text = formatReport(info);
  const doSend = typeof sendFn === 'function'
    ? sendFn
    : (jid, content, opts) => bot.sock.sendMessage(jid, content, opts);

  try {
    const sent = await doSend(targetJid, { text });
    if (sent?.key?.id) trackSentId(bot, sent.key.id);
    if (info?.messageId) markStatusReported(bot, info.messageId);
    debugLog.make('STATUS')('owner debug DM sent', {
      id: info.messageId || 'unknown',
      to: debugLog.maskJid(targetJid),
      result: info.reacted ? 'REACTED' : 'FAILED',
    });
    return true;
  } catch (err) {
    console.error(`[DEBUG-STATUS] owner debug DM failed: ${formatError(err)}`);
    return false;
  }
}

module.exports = {
  STATUS_DEBUG_HEADER,
  LAGOS_TZ,
  isEnabled,
  normalizeJid,
  getMainOwnerJid,
  getJidTypeLabel,
  formatJidWithType,
  resolveStatusTargetJid,
  isStatusInteractionMessage,
  markRealOwnerStatus,
  markStatusReported,
  shouldSuppressDebugDm,
  formatLagosTimestamp,
  formatError,
  resolveOwnerStatusMatch,
  formatReport,
  trackSentId,
  isTrackedId,
  isDebugMessage,
  sendOwnerDebugReport,
};

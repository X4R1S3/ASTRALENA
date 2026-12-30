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

'use strict';


const fs = require('fs');
const path = require('path');
const tz = require('./timezone');

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const DB = path.join(PROJECT_ROOT, 'database/greetings.json');

const VERSION = 2;
const SLOTS = ['morning', 'afternoon', 'evening', 'night'];
const TICK_MS = 30_000;
const GRACE_MIN = 45;
const MAX_RETRIES = 5;
const GAP_MS = [1800, 3200];

const META = {
    morning: {
        emoji: '☀️', deco: '🌅', title: 'GOOD MORNING', label: 'Morning',
        hello: 'Rise and shine,',
        wish: 'Have a blessed and beautiful morning! 🌤️',
    },
    afternoon: {
        emoji: '🌤️', deco: '🌴', title: 'GOOD AFTERNOON', label: 'Afternoon',
        hello: 'Warm afternoon wishes,',
        wish: 'Enjoy your afternoon and keep shining! 🌊',
    },
    evening: {
        emoji: '🌇', deco: '✨', title: 'GOOD EVENING', label: 'Evening',
        hello: 'Golden evening greetings,',
        wish: 'Have a calm, cosy and lovely evening! 🧚',
    },
    night: {
        emoji: '🌙', deco: '⭐', title: 'GOOD NIGHT', label: 'Night',
        hello: 'Sweet dreams,',
        wish: 'Sleep well, dream big and see you tomorrow! 🌌',
    },
};

const LINES = require('./greetingLines');

const DEFAULTS = {
    version: VERSION,
    card: true,
    name: '',
    tz: '',
    times: { morning: '07:00', afternoon: '12:00', evening: '16:00', night: '21:00' },
    groups: {},
};

function readSettings() {
    let raw = {};
    try { raw = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {   }
    if (raw.version !== VERSION) raw = { card: raw.card, tz: raw.tz, name: raw.name };
    return {
        ...DEFAULTS,
        ...Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined)),
        version: VERSION,
        times: { ...DEFAULTS.times, ...(raw.times || {}) },
        groups: { ...(raw.groups || {}) },
    };
}

function saveSettings(settings) {
    fs.mkdirSync(path.dirname(DB), { recursive: true });
    fs.writeFileSync(DB, JSON.stringify(settings, null, 2));
}

function update(mutator) {
    const settings = readSettings();
    mutator(settings);
    saveSettings(settings);
    return settings;
}

function currentZone(settings = readSettings()) {
    return (settings.tz && tz.normalize(settings.tz)) || tz.get();
}

function zonedParts(date, zone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', weekday: 'long',
    }).formatToParts(date);
    const get = t => parts.find(p => p.type === t)?.value;
    return {
        year: Number(get('year')), month: Number(get('month')), day: Number(get('day')),
        hour: Number(get('hour')) % 24, minute: Number(get('minute')), weekday: get('weekday'),
    };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function dateKey(p) {
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function clock12(hour, minute) {
    const h = hour % 12 === 0 ? 12 : hour % 12;
    return `${h}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

function parseHHMM(text) {
    const m = String(text || '').match(/^(\d{1,2}):(\d{2})$/);
    return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

function parseClock(input) {
    const m = String(input || '').trim().toLowerCase().replace(/\s+/g, '').match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
    if (!m) return null;
    let hour = Number(m[1]);
    const minute = Number(m[2] || 0);
    if (m[3]) {
        if (hour < 1 || hour > 12) return null;
        hour = (hour % 12) + (m[3] === 'pm' ? 12 : 0);
    }
    if (hour > 23 || minute > 59) return null;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function dayOfYear(p) {
    return Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 86400000) + 1;
}

function daysInYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function slotLabelTime(settings, slot) {
    const t = parseHHMM(settings.times[slot]);
    return t ? clock12(t.hour, t.minute) : settings.times[slot];
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

function cleanName(name) {
    return String(name || '').replace(/[*_~`@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);
}

function ownerJid(bot) {
    const owner = bot?.config?.owner;
    const number = String((typeof owner === 'object' ? owner?.number : owner) || '').replace(/[^0-9]/g, '');
    return number ? `${number}@s.whatsapp.net` : null;
}

function ownerName(bot, settings = readSettings()) {
    const cfg = bot?.config?.owner;
    return cleanName(settings.name || (typeof cfg === 'object' ? cfg?.name : '') || '');
}

function pickLine(slot, p, random = false) {
    const count = LINES[slot].length;
    if (random) return Math.floor(Math.random() * count);
    return (dayOfYear(p) * 7 + SLOTS.indexOf(slot) * 5) % count;
}

function buildGreeting(slot, settings, when, owner = {}, opts = {}) {
    const meta = META[slot];
    const zone = currentZone(settings);
    const p = zonedParts(when, zone);
    const time = clock12(p.hour, p.minute);
    const date = `${p.weekday}, ${p.day} ${MONTHS[p.month - 1]}`;
    const pct = Math.round((dayOfYear(p) / daysInYear(p.year)) * 100);
    const filled = Math.max(0, Math.min(10, Math.round(pct / 10)));
    const bar = '▰'.repeat(filled) + '▱'.repeat(10 - filled);

    const lineIndex = Number.isInteger(opts.lineIndex) ? opts.lineIndex : pickLine(slot, p, opts.random);
    const line = LINES[slot][lineIndex];
    const tag = owner.tag || `@${cleanName(owner.name) || 'friend'}`;
    const rule = '✦ ━━━━━━━━━━━━━━━━ ✦';
    const thin = '┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈';

    const out = [
        rule,
        `${meta.emoji}  *${meta.title}*  ${meta.deco}`,
        rule,
        '',
        `🌟 ${meta.hello} ${tag}!`,
        '',
        `❝ _${line}_ ❞`,
        '',
        thin,
        `🕒 *${time}*  ·  ${date} ${p.year}`,
        `🌍 ${tz.label(zone)}`,
        `${bar}  ${pct}% of ${p.year} done`,
        thin,
        meta.wish,
        '',
        '_ASTRALENA AI_',
    ];
    if (opts.preview) {
        out.push('', `🔎 _Preview · line ${lineIndex + 1}/${LINES[slot].length}_`);
    }

    return {
        caption: out.join('\n'),
        card: { name: cleanName(owner.name), time, date, zone: tz.label(zone), variant: lineIndex },
        lineIndex,
    };
}

async function sendGreeting(bot, slot, jid, { when = new Date(), lineIndex, random = false, preview = false, quoted } = {}) {
    if (!META[slot]) throw new Error(`Unknown greeting "${slot}"`);
    if (!jid) throw new Error('No chat to send the greeting to');
    const sock = bot?.sock;
    if (!sock) throw new Error('Bot is not connected');
    const owner = ownerJid(bot);
    if (!owner) throw new Error('Owner number is not configured');

    const settings = readSettings();

    let mentionJid = owner;
    if (String(jid).endsWith('@g.us')) {
        try {
            const meta = await require('./groupMetaCache').get(bot, jid);
            const digits = owner.split('@')[0];
            const hit = (meta?.participants || []).find(x => [x.id, x.jid, x.phoneNumber].some(v => String(v || '').split('@')[0].split(':')[0] === digits));
            if (hit?.id) mentionJid = hit.id;
        } catch {   }
    }

    const built = buildGreeting(slot, settings, when, { name: ownerName(bot, settings), tag: `@${mentionJid.split('@')[0].split(':')[0]}` }, { lineIndex, random, preview });
    const sendOpts = quoted ? { quoted } : undefined;
    const mentions = [mentionJid];

    if (settings.card) {
        try {
            const { renderGreetingCard } = require('./greetingCard');
            const image = await renderGreetingCard(slot, built.card);
            await sock.sendMessage(jid, { image, mimetype: 'image/jpeg', caption: built.caption, mentions }, sendOpts);
            return { lineIndex: built.lineIndex };
        } catch (err) {
            console.warn('[greetings] card failed, sending text:', err.message);
        }
    }
    await sock.sendMessage(jid, { text: built.caption, mentions }, sendOpts);
    return { lineIndex: built.lineIndex };
}

function isGroupJid(jid) {
    return typeof jid === 'string' && /^[0-9-]+@g\.us$/.test(jid);
}

function enabledGroups(settings = readSettings()) {
    return Object.entries(settings.groups).filter(([, g]) => g && g.enabled).map(([jid]) => jid);
}

function dueSlots(settings, now = new Date()) {
    const zone = currentZone(settings);
    const p = zonedParts(now, zone);
    const key = dateKey(p);
    const nowMinutes = p.hour * 60 + p.minute;
    const due = [];
    for (const slot of SLOTS) {
        const t = parseHHMM(settings.times[slot]);
        if (!t) continue;
        const start = t.hour * 60 + t.minute;
        if (nowMinutes >= start && nowMinutes < start + GRACE_MIN) due.push({ slot, key });
    }
    return due;
}

function enableGroup(jid, now = new Date()) {
    return update(s => {
        const prev = s.groups[jid] || {};
        const lastSent = { ...(prev.lastSent || {}) };
        for (const { slot, key } of dueSlots(s, now)) if (!lastSent[slot]) lastSent[slot] = key;
        s.groups[jid] = { ...prev, enabled: true, lastSent, since: prev.since || Date.now() };
    });
}

function disableGroup(jid) {
    return update(s => { if (s.groups[jid]) s.groups[jid].enabled = false; });
}

const retries = new Map();
let running = false;

async function tick(bot, now = new Date()) {
    if (running) return [];
    running = true;
    const sent = [];
    try {
        if (!bot?.sock) return sent;
        const settings = readSettings();
        const groups = enabledGroups(settings);
        if (!groups.length) return sent;

        if (retries.size > 500) retries.clear();

        for (const { slot, key } of dueSlots(settings, now)) {
            for (const jid of groups) {
                const id = `${key}:${slot}:${jid}`;
                if ((retries.get(id) || 0) >= MAX_RETRIES) continue;
                if (readSettings().groups[jid]?.lastSent?.[slot] === key) continue;
                if (!readSettings().groups[jid]?.enabled) continue;

                update(s => { if (s.groups[jid]) (s.groups[jid].lastSent ||= {})[slot] = key; });
                try {
                    await sendGreeting(bot, slot, jid, { when: now });
                    sent.push({ slot, jid });
                    retries.delete(id);
                } catch (err) {
                    retries.set(id, (retries.get(id) || 0) + 1);
                    update(s => { if (s.groups[jid]?.lastSent?.[slot] === key) delete s.groups[jid].lastSent[slot]; });
                    console.warn(`[greetings] ${slot} not sent to ${jid} (${err.message}), will retry`);
                }
                await sleep(GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]));
            }
        }
    } finally {
        running = false;
    }
    return sent;
}

function stop() {
    if (globalThis.__astralenaGreetTimer) clearInterval(globalThis.__astralenaGreetTimer);
    globalThis.__astralenaGreetTimer = null;
}

function init(bot) {
    stop();
    globalThis.__astralenaGreetBot = bot;
    globalThis.__astralenaGreetTimer = setInterval(() => tick(bot).catch(() => {}), TICK_MS);
    globalThis.__astralenaGreetTimer.unref?.();

    if (!globalThis.__astralenaGreetTzHook) {
        globalThis.__astralenaGreetTzHook = true;
        tz.onChange(() => { const b = globalThis.__astralenaGreetBot; if (b) tick(b).catch(() => {}); });
    }
    setTimeout(() => tick(bot).catch(() => {}), 5000).unref?.();
}

function ensureRunning(bot) {
    if (!globalThis.__astralenaGreetTimer || globalThis.__astralenaGreetBot !== bot) init(bot);
}

module.exports = {
    SLOTS,
    META,
    LINES,
    init,
    stop,
    ensureRunning,
    tick,
    readSettings,
    saveSettings,
    update,
    sendGreeting,
    buildGreeting,
    ownerJid,
    ownerName,
    cleanName,
    dueSlots,
    currentZone,
    zonedParts,
    parseClock,
    slotLabelTime,
    clock12,
    isGroupJid,
    enabledGroups,
    enableGroup,
    disableGroup,
};
    

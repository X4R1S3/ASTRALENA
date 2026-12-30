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


const fs   = require('fs-extra');
const path = require('path');

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const DB = path.join(PROJECT_ROOT, 'database/permit.json');

const RECURRING_TYPE = 'sch-permit';
const TIMER_CHAT     = 'permit';
const tz             = require('./timezone');

const RESTRICTED_CMD_CATEGORIES = new Set(['owner', 'admin', 'bot']);
const RESTRICTED_CATEGORIES = new Set(['owner', 'admin', 'bot', 'group']);
const NEVER_PERMIT = new Set([
    'addcoins', 'givecoins', 'removecoins', 'setcoins', 'setlevel', 'reseteconomy',
    'eval', '$', 'shell', 'exec', 'permit',
]);
const PERMISSION_PATTERN = /\b_?is(?:Owner|Mod|Sudo|Admin|BotAdmin)\b/;

let _snap = null, _snapAt = 0;
let _win = null,  _winAt = 0;

function load() {
    let d = {};
    try { d = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {}
    if (!d || typeof d !== 'object') d = {};
    if (typeof d.enabled !== 'boolean') d.enabled = true;
    if (!d.grants || typeof d.grants !== 'object') d.grants = {};
    return d;
}

function save(d) {
    fs.ensureDirSync(path.dirname(DB));
    fs.writeFileSync(DB, JSON.stringify(d, null, 2));
    _snap = d; _snapAt = Date.now();
}

function snapshot() {
    if (_snap && Date.now() - _snapAt < 2000) return _snap;
    _snap = load(); _snapAt = Date.now();
    return _snap;
}

function windows() {
    if (_win && Date.now() - _winAt < 5000) return _win;
    try { _win = require('./mute-core').listRecurringByType(RECURRING_TYPE); }
    catch { _win = []; }
    _winAt = Date.now();
    return _win;
}

function touch() { _snap = null; _win = null; }

function lagosMinutes(now = Date.now()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz.get(), hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date(now));
    const h = parseInt(parts.find(p => p.type === 'hour').value, 10) % 24;
    const mi = parseInt(parts.find(p => p.type === 'minute').value, 10);
    return h * 60 + mi;
}

function inWindow(rec, now = Date.now()) {
    const from = rec.timeFrom.hour * 60 + rec.timeFrom.minute;
    const to   = rec.timeTo.hour * 60 + rec.timeTo.minute;
    if (from === to) return false;
    const cur = lagosMinutes(now);
    return from < to ? (cur >= from && cur < to) : (cur >= from || cur < to);
}

const hhmm = t => `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;

function activeGrant(g, now) {
    return !!g && (!g.startsAt || now >= g.startsAt) && (!g.expiresAt || now < g.expiresAt);
}

function restrictionReason(command) {
    if (!command) return 'unknown command';
    const name = String(command.name || '').toLowerCase();
    const cat  = String(command.category || '').toLowerCase();

    if (NEVER_PERMIT.has(name))          return 'sensitive command';
    if (command.ownerOnly)               return 'owner-only command';
    if (command.sudoOnly)                return 'sudo-only command';
    if (command.adminOnly)               return 'admin-only command';
    if (command.owner === true || command.modOnly === true) return 'owner-only command';

    const perm = String(command.permission || '').toLowerCase();
    if (['owner', 'admin', 'sudo', 'mod'].includes(perm)) return `${perm}-only command`;

    if (cat === 'owner') return 'owner command';
    if (cat === 'admin') return 'admin command';
    if (RESTRICTED_CMD_CATEGORIES.has(cat)) return 'bot-management command';

    const meta = `${command.description || ''} ${command.desc || ''}`;
    if (/\[(owner|admin|mod|sudo)\]|\b(owner|admin|sudo|mod)s?[- ]only\b/i.test(meta)) return 'owner/admin command';

    try {
        const fn = command.__origExecute || command.execute;
        if (fn && PERMISSION_PATTERN.test(Function.prototype.toString.call(fn))) {
            return 'it checks owner/admin rights itself';
        }
    } catch {}
    return null;
}

function splitLeadingTarget(bot, words) {
    const cats = categoriesOf(bot);
    const maxWords = Math.max(1, ...[...cats].map(c => c.split(' ').length));
    for (let n = Math.min(maxWords, words.length); n >= 2; n--) {
        const cand = words.slice(0, n).join(' ').toLowerCase();
        if (cats.has(cand)) return { text: words.slice(0, n).join(' '), rest: words.slice(n) };
    }
    return { text: words[0] || '', rest: words.slice(1) };
}

function categoriesOf(bot) {
    const set = new Set();
    for (const c of bot.commands.values()) {
        const cat = String(c.category || '').toLowerCase();
        if (cat) set.add(cat);
    }
    return set;
}


function resolveTarget(bot, raw) {
    let name = String(raw || '').trim().toLowerCase();
    const prefix = String(bot.prefix || '').toLowerCase();
    if (prefix && prefix !== 'null' && name.startsWith(prefix)) name = name.slice(prefix.length);
    if (!name) return { ok: false, error: 'Tell me which command (or category) — e.g. ping or economy.' };

    const cmd   = bot.commandHandler.getCommand(name);
    const isCat = categoriesOf(bot).has(name);

    if (isCat && RESTRICTED_CATEGORIES.has(name)) {
        const never = name === 'owner' || name === 'admin';
        return { ok: false, error: never
            ? `The *${name}* category can't be permitted — owner/admin commands are never permittable.`
            : `The *${name}* category can't be permitted as a whole (it holds management commands). You can still permit individual safe commands from it.` };
    }

    if (isCat && (name === 'economy' || !cmd)) {
        return { ok: true, type: 'cat', name, key: `cat:${name}`, label: `all ${name} commands` };
    }

    if (cmd) {
        const why = restrictionReason(cmd);
        if (why) return { ok: false, error: `*${bot.prefix || ''}${cmd.name}* can't be permitted (${why}).` };
        const n = String(cmd.name).toLowerCase();
        return { ok: true, type: 'cmd', name: n, key: `cmd:${n}`, label: `${bot.prefix || ''}${n}` };
    }

    return { ok: false, error: `No command or category called *${name}*.` };
}

function describeKey(bot, key) {
    const [type, ...rest] = String(key).split(':');
    const name = rest.join(':');
    return type === 'cat' ? `${name} (category)` : `${bot?.prefix || '.'}${name}`;
}

function isCommandPermitted(bot, command) {
    if (!command) return false;
    const d = snapshot();
    if (!d.enabled) return false;

    const now  = Date.now();
    const name = String(command.name || '').toLowerCase();
    const cat  = String(command.category || '').toLowerCase();

    const catOk = !!cat && !RESTRICTED_CATEGORIES.has(cat);

    let covered = activeGrant(d.grants[`cmd:${name}`], now)
        || (catOk && activeGrant(d.grants[`cat:${cat}`], now));
    if (!covered) {
        covered = windows().some(r =>
            (r.target === `cmd:${name}` || (catOk && r.target === `cat:${cat}`)) && inWindow(r, now));
    }
    if (!covered) return false;

    return !restrictionReason(command);
}

function commandFromText(bot, text) {
    const raw = String(text || '');
    const t = raw.trim();
    if (!t) return null;
    const first = (t.split(/ +/)[0] || '').toLowerCase();
    const getCommand = n => bot.commandHandler.getCommand(n);

    const np = first ? getCommand(first) : null;
    if (np && np.noPrefix === true) return np;

    const rawPrefix = bot.config?.prefix ?? bot.prefix ?? '.';
    const noPrefixMode = !rawPrefix || String(rawPrefix).toLowerCase() === 'null';
    if (noPrefixMode) return np || null;

    if (!raw.startsWith(bot.prefix)) return null;
    const name = raw.slice(bot.prefix.length).trim().split(/ +/)[0]?.toLowerCase();
    const cmd = name ? getCommand(name) : null;
    return cmd && cmd.noPrefix !== true ? cmd : null;
}

function isTextPermitted(bot, text) {
    try { return isCommandPermitted(bot, commandFromText(bot, text)); }
    catch { return false; }
}

function cancelTimers(key) {
    const mc = require('./mute-core');
    mc.cancel({ type: 'permitStart', chat: TIMER_CHAT, target: key });
    mc.cancel({ type: 'permitEnd',   chat: TIMER_CHAT, target: key });
}

function armTimers(key, { startsAt, expiresAt }, notifyChat, by) {
    const mc = require('./mute-core');
    cancelTimers(key);
    const extra = { notifyChat };
    if (startsAt)  mc.schedule({ type: 'permitStart', chat: TIMER_CHAT, target: key, expiresAt: startsAt,  mutedBy: by, extra });
    if (expiresAt) mc.schedule({ type: 'permitEnd',   chat: TIMER_CHAT, target: key, expiresAt: expiresAt, mutedBy: by, extra });
}

async function onTimerJob(bot, job) {
    const key = job.target;
    const chat = job.notifyChat;
    const label = describeKey(bot, key);
    let text = null;

    if (job.type === 'permitStart') {
        text = `🔓 *Permit active:* ${label} is now open to everyone.`;
    } else if (job.type === 'permitEnd') {
        const d = load();
        const g = d.grants[key];
        if (g && g.expiresAt && g.expiresAt <= Date.now()) {
            delete d.grants[key];
            save(d);
        }
        text = `🔒 *Permit ended:* ${label} is back to normal.`;
    }
    if (text && chat) await bot.sendMessage(chat, { text }).catch(() => {});
}

function grant(target, window, { by = null, notifyChat = null } = {}) {
    const d = load();
    d.grants[target.key] = {
        type: target.type, name: target.name,
        startsAt: window.startsAt || null,
        expiresAt: window.expiresAt || null,
        by, at: Date.now(),
    };
    save(d);
    try { armTimers(target.key, window, notifyChat, by); } catch (e) { console.error('[permit] timer failed:', e.message); }
    return d.enabled;
}

function revoke(key) {
    const d = load();
    const hadGrant = !!d.grants[key];
    delete d.grants[key];
    save(d);
    try { cancelTimers(key); } catch {}
    let windowsRemoved = 0;
    try { windowsRemoved = require('./mute-core').cancelRecurringByType(RECURRING_TYPE, key); } catch {}
    touch();
    return { hadGrant, windowsRemoved };
}

function setEnabled(on) {
    const d = load();
    const changed = d.enabled !== !!on;
    d.enabled = !!on;
    save(d);
    return changed;
}

function isEnabled() { return load().enabled; }

function storedKeys() { return Object.keys(load().grants); }

function clearAll() {
    const d = load();
    const grants = Object.keys(d.grants).length;
    d.grants = {};
    save(d);
    try { require('./mute-core').cancelAll({ chat: TIMER_CHAT }); } catch {}
    let wins = 0;
    try { wins = require('./mute-core').cancelRecurringByType(RECURRING_TYPE); } catch {}
    touch();
    return { grants, windows: wins };
}

function addWindow({ target, by, timeFrom, timeTo }) {
    const id = require('./mute-core').addRecurring({
        chat: TIMER_CHAT, target: target.key, mutedBy: by, type: RECURRING_TYPE, timeFrom, timeTo,
    });
    touch();
    return id;
}

function countCategory(bot, cat) {
    let ok = 0, locked = 0;
    const seen = new Set();
    for (const c of bot.commands.values()) {
        if (seen.has(c)) continue;
        seen.add(c);
        if (String(c.category || '').toLowerCase() !== cat) continue;
        restrictionReason(c) ? locked++ : ok++;
    }
    return { ok, locked };
}

function renderList(bot) {
    const { humanize } = require('./mute-core');
    const P = bot.prefix || '.';
    const d = load();
    const now = Date.now();
    const lines = [];

    const grants = Object.entries(d.grants).filter(([, g]) => !g.expiresAt || g.expiresAt > now);
    const wins = windows();

    const fmtWhen = g => {
        if (g.startsAt && g.startsAt > now) {
            return `starts in ${humanize(g.startsAt - now)}` + (g.expiresAt ? `, lasts ${humanize(g.expiresAt - g.startsAt)}` : ', until removed');
        }
        return g.expiresAt ? `${humanize(g.expiresAt - now)} left` : 'until removed';
    };

    const cmds = grants.filter(([k]) => k.startsWith('cmd:'));
    const cats = grants.filter(([k]) => k.startsWith('cat:'));

    if (cmds.length) {
        lines.push('*Commands*');
        for (const [k, g] of cmds) lines.push(`• ${P}${k.slice(4)} — ${fmtWhen(g)}`);
    }
    if (cats.length) {
        if (lines.length) lines.push('');
        lines.push('*Categories*');
        for (const [k, g] of cats) {
            const name = k.slice(4);
            const c = countCategory(bot, name);
            lines.push(`• ${name} — ${fmtWhen(g)} (${c.ok} cmds${c.locked ? `, ${c.locked} owner/admin stay locked` : ''})`);
        }
    }
    if (wins.length) {
        if (lines.length) lines.push('');
        lines.push('*Daily schedules* _(Nigeria time)_');
        for (const r of wins) {
            const live = inWindow(r, now) ? ' 🟢 active now' : '';
            lines.push(`• ${describeKey(bot, r.target).replace(' (category)', ' (all)')} — ${hhmm(r.timeFrom)} → ${hhmm(r.timeTo)}${live}`);
        }
    }

    const head = `🔓 *PERMIT LIST*\nSystem: ${d.enabled ? '*ON* ✅' : '*OFF* ❌'}  •  Bot mode: *${String(bot.config?.mode || 'public').toUpperCase()}*`;
    if (!lines.length) return `${head}\n\nNo permits set.\nTry: ${P}permit ping`;
    return `${head}\n\n${lines.join('\n')}`;
}

module.exports = {
    RECURRING_TYPE, TIMER_CHAT,
    restrictionReason, resolveTarget, splitLeadingTarget, describeKey,
    isCommandPermitted, isTextPermitted, commandFromText,
    grant, revoke, setEnabled, isEnabled, storedKeys, clearAll, addWindow,
    onTimerJob, renderList, countCategory, hhmm, touch,
};


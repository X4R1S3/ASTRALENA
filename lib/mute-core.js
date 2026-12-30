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

const cron      = require('node-cron');
const tz        = require('./timezone');
const fs        = require('fs-extra');
const path      = require('path');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');


const JOBS_DB       = path.join(PROJECT_ROOT, 'database/muteSchedules.json');
const RECURRING_DB  = path.join(PROJECT_ROOT, 'database/recurringSchedules.json');

const readJobs  = () => { try { return JSON.parse(fs.readFileSync(JOBS_DB, 'utf8')); } catch { return {}; } };
const saveJobs  = (d) => { fs.ensureDirSync(path.dirname(JOBS_DB)); fs.writeFileSync(JOBS_DB, JSON.stringify(d, null, 2)); };
const readRec   = () => { try { return JSON.parse(fs.readFileSync(RECURRING_DB, 'utf8')); } catch { return {}; } };
const saveRec   = (d) => { fs.ensureDirSync(path.dirname(RECURRING_DB)); fs.writeFileSync(RECURRING_DB, JSON.stringify(d, null, 2)); };

const genId     = () => `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

let _bot          = null;
let _warnTimers   = new Map();
let _cronStarted  = false;
let _recurringCrons = new Map();

function parseTime(str) {
    if (!str) return null;
    const match = String(str).trim().match(/^(\d+(?:\.\d+)?)\s*(s|sec|secs|m|min|mins|h|hr|hrs|d|day|days|w|week|weeks)$/i);
    if (!match) return null;
    const n = parseFloat(match[1]);
    const u = match[2][0].toLowerCase();
    return Math.round(n * { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 }[u]);
}

function humanize(ms) {
    if (!ms || ms <= 0) return '0s';
    if (ms >= 604800000) { const w = Math.floor(ms / 604800000), r = ms % 604800000; return r >= 86400000 ? `${w}w ${Math.floor(r / 86400000)}d` : `${w}w`; }
    if (ms >= 86400000)  { const d = Math.floor(ms / 86400000),  r = ms % 86400000;  return r >= 3600000  ? `${d}d ${Math.floor(r / 3600000)}h`  : `${d}d`; }
    if (ms >= 3600000)   { const h = Math.floor(ms / 3600000),   r = ms % 3600000;   return r >= 60000    ? `${h}h ${Math.floor(r / 60000)}m`    : `${h}h`; }
    if (ms >= 60000)     { const m = Math.floor(ms / 60000),     r = ms % 60000;     return r >= 1000     ? `${m}m ${Math.floor(r / 1000)}s`     : `${m}m`; }
    return `${Math.round(ms / 1000)}s`;
}

function parseTimeOfDay(str) {
    if (!str) return null;
    str = str.trim().toLowerCase();
    const m12 = str.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
    if (m12) {
        let h = parseInt(m12[1], 10), min = parseInt(m12[2] || '0', 10);
        if (m12[3] === 'pm' && h !== 12) h += 12;
        if (m12[3] === 'am' && h === 12) h = 0;
        return { hour: h, minute: min };
    }
    const m24 = str.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) return { hour: parseInt(m24[1], 10), minute: parseInt(m24[2], 10) };
    return null;
}

function toCronExpr({ hour, minute }) {
    return `${minute} ${hour} * * *`;
}

async function _allMentions(chat) {
    try {
        const meta = await _bot.sock.groupMetadata(chat);
        return meta.participants.map(p => p.id || p.jid).filter(Boolean);
    } catch { return []; }
}

async function _execute(job, isWarning = false) {
    if (!_bot || !_bot.sock || isWarning) return;

    if (job.type === 'permitStart' || job.type === 'permitEnd') {
        try { await require('./permit').onTimerJob(_bot, job); }
        catch (e) { console.error('[mute-core] permit job failed:', e.message); }
        return;
    }

    if (job.type === 'banStart' || job.type === 'banEnd') {
        try { await require('./banStore').onTimerJob(_bot, job); }
        catch (e) { console.error('[mute-core] ban job failed:', e.message); }
        return;
    }

    if (job.type === 'tkickAdd') {
        try { await require('./tkickCore').onTimerJob(_bot, job); }
        catch (e) { console.error('[mute-core] tkick job failed:', e.message); }
        return;
    }

    const muteStore = require('./muteStore');
    const chat      = job.chat;

    if (job.type === 'antiUnmute') {
        try {
            const entry = muteStore.rawChatMute(job.target, chat);
            if (!entry || entry.mutedAt !== job.mutedAtStamp) return;
            muteStore.clearChatMute(job.target, chat);
            await _bot.sendMessage(chat, {
                text: `\`\`\`\n@${job.target.split('@')[0]}\nOrbital silence has ended.\nThe communication channel is open again.\n\`\`\``,
                mentions: [job.target]
            }).catch(() => {});
        } catch (e) { console.error('[mute-core] antiUnmute failed:', e.message); }
        return;
    }

    if (isWarning) {
        return;
    }

    switch (job.type) {
        case 'muteGroup':
            try { await _bot.sock.groupSettingUpdate(chat, 'announcement'); } catch {}
            await _bot.sendMessage(chat, { text: 'Orbital control has placed this group in communication lockdown.' }).catch(() => {});
            break;

        case 'unmuteGroup':
            try { await _bot.sock.groupSettingUpdate(chat, 'not_announcement'); } catch {}
            await _bot.sendMessage(chat, { text: 'The group channel has reopened and orbital silence has ended.' }).catch(() => {});
            break;

        case 'muteUser':
            muteStore.setMute(job.target, { stickersOnly: false, mutedBy: job.mutedBy, chat, mutedAt: Date.now() });
            await _bot.sendMessage(chat, { text: `\`\`\`\n@${job.target.split('@')[0]} has entered a communication blackout ${label}.\n\`\`\`` }).catch(() => {});
            break;

        case 'unmuteUser':
            muteStore.clearMute(job.target);
            await _bot.sendMessage(chat, { text: `\`\`\`\n@${job.target.split('@')[0]} has exited the communication blackout ${label}.\n\`\`\`` }).catch(() => {});
            break;

        case 'muteStickerUser':
            muteStore.setMute(job.target, { stickersOnly: true, mutedBy: job.mutedBy, chat, mutedAt: Date.now() });
            await _bot.sendMessage(chat, { text: `\`\`\`\n@${job.target.split('@')[0]}'s sticker transmissions are blocked ${label}.\n\`\`\`` }).catch(() => {});
            break;

        case 'unmuteStickerUser':
            muteStore.clearMute(job.target);
            await _bot.sendMessage(chat, { text: `\`\`\`\n@${job.target.split('@')[0]}'s sticker transmissions are restored ${label}.\n\`\`\`` }).catch(() => {});
            break;
    }
}

function _armWarning(job) {
    if (job.type === 'permitStart' || job.type === 'permitEnd') return;
    if (job.type === 'banStart' || job.type === 'banEnd') return;
    if (job.type === 'tkickAdd') return;
    if (job.type === 'antiUnmute') return;
    const delay = job.expiresAt - Date.now() - 5000;
    if (delay <= 0 || delay > 7 * 24 * 3600 * 1000) return;
    const h = setTimeout(async () => {
        _warnTimers.delete(job.id);
        if (!_bot) return;
        const jobs = readJobs();
        if (!jobs[job.id]) return;
        await _execute(job, true);
    }, delay);
    _warnTimers.set(job.id, h);
}

function _clearWarning(id) {
    const h = _warnTimers.get(id);
    if (h) { clearTimeout(h); _warnTimers.delete(id); }
}

function schedule({ type, chat, target = null, expiresAt, mutedBy = null, extra = null }) {
    const id  = genId();
    const job = { id, type, chat, target, expiresAt, mutedBy, createdAt: Date.now(), ...(extra || {}) };
    const db  = readJobs();
    db[id]    = job;
    saveJobs(db);
    return id;
}

function cancel({ type, chat, target = null }) {
    const db = readJobs();
    for (const id of Object.keys(db)) {
        const j = db[id];
        if (j.type === type && j.chat === chat && (target === null || j.target === target)) {
            _clearWarning(id);
            delete db[id];
        }
    }
    saveJobs(db);
}

function cancelAll({ chat, target = null }) {
    const db = readJobs();
    for (const id of Object.keys(db)) {
        const j = db[id];
        if (j.chat === chat && (target === null || j.target === target)) {
            _clearWarning(id);
            delete db[id];
        }
    }
    saveJobs(db);
}

function addRecurring({ chat, target = null, mutedBy = null, type, timeFrom, timeTo }) {
    const id  = genId();
    const rec = { id, chat, target, mutedBy, type, timeFrom, timeTo, createdAt: Date.now() };
    const db  = readRec();
    db[id]    = rec;
    saveRec(db);
    _startRecurring(rec);
    return id;
}

function cancelRecurring(chat, id = null) {
    const db = readRec();
    for (const rid of Object.keys(db)) {
        const r = db[rid];
        if (r.chat === chat && (id === null || rid === id)) {
            const jobs = _recurringCrons.get(rid);
            if (jobs) { jobs.forEach(j => j.stop()); _recurringCrons.delete(rid); }
            delete db[rid];
        }
    }
    saveRec(db);
}

function listRecurring(chat) {
    const db = readRec();
    return Object.values(db).filter(r => r.chat === chat);
}

function listRecurringByType(type) {
    const db = readRec();
    return Object.values(db).filter(r => r.type === type);
}

function cancelRecurringByType(type, target = null) {
    const db = readRec();
    let count = 0;
    for (const rid of Object.keys(db)) {
        const r = db[rid];
        if (r.type !== type) continue;
        if (target !== null && r.target !== target) continue;
        const jobs = _recurringCrons.get(rid);
        if (jobs) { jobs.forEach(j => j.stop()); _recurringCrons.delete(rid); }
        delete db[rid];
        count++;
    }
    saveRec(db);
    return count;
}

function _startRecurring(rec) {
    if (rec.type === 'sch-permit') return;
    if (rec.type === 'sch-ban' || rec.type === 'sch-unban') return;

    const fromExpr  = toCronExpr(rec.timeFrom);
    const toExpr    = toCronExpr(rec.timeTo);
    const jobs      = [];

    const { fromAction, toAction } = _resolveRecurringActions(rec.type);

    const fromJob = cron.schedule(fromExpr, async () => {
        if (!_bot) return;
        const job = { type: fromAction, chat: rec.chat, target: rec.target, mutedBy: rec.mutedBy, source: 'schedule' };
        await _execute(job, false);
    }, { timezone: tz.get() });

    const toJob = cron.schedule(toExpr, async () => {
        if (!_bot) return;
        const job = { type: toAction, chat: rec.chat, target: rec.target, mutedBy: rec.mutedBy, source: 'schedule' };
        await _execute(job, false);
    }, { timezone: tz.get() });

    jobs.push(fromJob, toJob);
    _recurringCrons.set(rec.id, jobs);
}

function _rearmRecurring() {
    for (const jobs of _recurringCrons.values()) jobs.forEach((j) => { try { j.stop(); } catch {} });
    _recurringCrons.clear();
    if (!_bot) return;
    for (const r of Object.values(readRec())) { try { _startRecurring(r); } catch {} }
}
tz.onChange(_rearmRecurring);

function _resolveRecurringActions(type) {
    switch (type) {
        case 'sch-muteGroup':    return { fromAction: 'muteGroup',         toAction: 'unmuteGroup' };
        case 'sch-unmuteGroup':  return { fromAction: 'unmuteGroup',       toAction: 'muteGroup' };
        case 'sch-muteUser':     return { fromAction: 'muteUser',          toAction: 'unmuteUser' };
        case 'sch-unmuteUser':   return { fromAction: 'unmuteUser',        toAction: 'muteUser' };
        default:                 return { fromAction: type, toAction: type };
    }
}

async function _sweep() {
    if (!_bot) return;
    const db  = readJobs();
    const now = Date.now();
    let changed = false;

    for (const id of Object.keys(db)) {
        const job = db[id];
        if (!job.expiresAt || job.expiresAt > now) continue;
        delete db[id];
        changed = true;
        _clearWarning(id);
        try { await _execute(job, false); } catch (e) { console.error('[mute-core] job failed:', e.message); }
    }
    if (changed) saveJobs(db);
}

function init(bot) {
    _bot = bot;

    _sweep().catch(() => {});

    if (!_cronStarted) {
        _cronStarted = true;
        cron.schedule('*/10 * * * * *', () => _sweep().catch(() => {}));
    }

    const db = readJobs();
    for (const job of Object.values(db)) {
        if (job.expiresAt && job.expiresAt > Date.now()) _armWarning(job);
    }

    const rec = readRec();
    for (const r of Object.values(rec)) {
        if (!_recurringCrons.has(r.id)) _startRecurring(r);
    }
}

module.exports = {
    parseTime, humanize, parseTimeOfDay, toCronExpr,
    schedule, cancel, cancelAll,
    addRecurring, cancelRecurring, listRecurring,
    listRecurringByType, cancelRecurringByType,
    init
};



                           

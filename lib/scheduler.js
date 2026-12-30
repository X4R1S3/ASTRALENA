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


const DB = path.join(PROJECT_ROOT, 'database/scheduledJobs.json');
const _timeouts = new Map();
let _bot = null;
let _sweepInterval = null;

const readDB  = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB  = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };
const genId   = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function schedule({ type, dueAt, chat, target = null, issuedBy = null }) {
    const id  = genId();
    const job = { id, type, dueAt, chat, target, issuedBy, createdAt: Date.now() };
    const db  = readDB();
    db[id] = job;
    saveDB(db);
    _armTimeout(job);
    return job;
}

function cancelMatching({ type, chat, target = null }) {
    const db = readDB();
    let count = 0;
    for (const id of Object.keys(db)) {
        const j = db[id];
        if (j.chat === chat && j.type === type && (target === null || j.target === target)) {
            _clearTimeout(id);
            delete db[id];
            count++;
        }
    }
    saveDB(db);
    return count;
}

function _clearTimeout(id) {
    const h = _timeouts.get(id);
    if (h) { clearTimeout(h); _timeouts.delete(id); }
}

function _armTimeout(job) {
    _clearTimeout(job.id);
    const delay = job.dueAt - Date.now();
    const capped = Math.min(Math.max(delay, 0), 2147483647);
    const handle = setTimeout(() => _runJob(job.id).catch(e => console.error('[scheduler]', e.message)), capped);
    _timeouts.set(job.id, handle);
}

async function _runJob(id) {
    const db  = readDB();
    const job = db[id];
    if (!job) return;
    delete db[id];
    saveDB(db);
    _clearTimeout(id);

    if (!_bot || !_bot.sock) return;
    try {
        await _execute(job);
    } catch (e) {
        console.error(`[scheduler] job ${job.type} failed:`, e.message);
    }
}

async function _execute(job) {
    const bot = _bot;
    switch (job.type) {
        case 'lock':
            await bot.sock.groupSettingUpdate(job.chat, 'announcement');
            await bot.sendMessage(job.chat, { text: '🔒 *Group locked* (scheduled) — only admins can send messages.' }).catch(() => {});
            break;
        case 'unlock':
            await bot.sock.groupSettingUpdate(job.chat, 'not_announcement');
            await bot.sendMessage(job.chat, { text: '🔓 *Group unlocked* — timer expired.' }).catch(() => {});
            break;
        case 'muteuser': {
            const { setMute } = require('./muteStore');
            setMute(job.target, { stickersOnly: false, mutedBy: job.issuedBy, chat: job.chat, mutedAt: Date.now() });
            await bot.sendMessage(job.chat, { text: `\`\`\`\n@${job.target.split('@')[0]} has entered a scheduled communication blackout.\n\`\`\`` }).catch(() => {});
            break;
        }
        case 'unmuteuser': {
            const { clearMute } = require('./muteStore');
            clearMute(job.target);
            await bot.sendMessage(job.chat, { text: `\`\`\`\nOrbital silence has ended for @${job.target.split('@')[0]}; the timer expired.\n\`\`\`` }).catch(() => {});
            break;
        }
        case 'mutesticker': {
            const { setMute } = require('./muteStore');
            setMute(job.target, { stickersOnly: true, mutedBy: job.issuedBy, chat: job.chat, mutedAt: Date.now() });
            await bot.sendMessage(job.chat, { text: `\`\`\`\n@${job.target.split('@')[0]}'s sticker transmissions are blocked by schedule.\n\`\`\`` }).catch(() => {});
            break;
        }
        case 'unmutesticker': {
            const { clearMute } = require('./muteStore');
            clearMute(job.target);
            await bot.sendMessage(job.chat, { text: `\`\`\`\n@${job.target.split('@')[0]}'s sticker transmissions are restored; the timer expired.\n\`\`\`` }).catch(() => {});
            break;
        }
    }
}

function init(bot) {
    _bot = bot;
    const db = readDB();
    const now = Date.now();
    for (const job of Object.values(db)) {
        if (job.dueAt <= now) {
            _runJob(job.id).catch(e => console.error('[scheduler] overdue job failed:', e.message));
        } else {
            _armTimeout(job);
        }
    }
    if (_sweepInterval) clearInterval(_sweepInterval);
    _sweepInterval = setInterval(() => {
        const cur = readDB();
        const t = Date.now();
        for (const job of Object.values(cur)) {
            if (job.dueAt <= t) _runJob(job.id).catch(e => console.error('[scheduler] sweep job failed:', e.message));
        }
    }, 15000);
}

module.exports = { schedule, cancelMatching, init };

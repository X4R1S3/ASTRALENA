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

const DEFAULT_TZ = 'Africa/Lagos';
let current = null;
const listeners = [];

const ABBREVIATIONS = {
    UTC: 'UTC', GMT: 'UTC', Z: 'UTC', UT: 'UTC',
    WAT: 'Africa/Lagos', CAT: 'Africa/Maputo', EAT: 'Africa/Nairobi', SAST: 'Africa/Johannesburg', WAST: 'Africa/Windhoek',
    CET: 'Europe/Paris', CEST: 'Europe/Paris', EET: 'Europe/Athens', EEST: 'Europe/Athens', WET: 'Europe/Lisbon', BST: 'Europe/London', MSK: 'Europe/Moscow',
    EST: 'America/New_York', EDT: 'America/New_York', CST: 'America/Chicago', CDT: 'America/Chicago',
    MST: 'America/Denver', MDT: 'America/Denver', PST: 'America/Los_Angeles', PDT: 'America/Los_Angeles',
    AKST: 'America/Anchorage', HST: 'Pacific/Honolulu', AST: 'America/Halifax', NST: 'America/St_Johns',
    IST: 'Asia/Kolkata', PKT: 'Asia/Karachi', GST: 'Asia/Dubai', ICT: 'Asia/Bangkok', WIB: 'Asia/Jakarta',
    SGT: 'Asia/Singapore', HKT: 'Asia/Hong_Kong', PHT: 'Asia/Manila', KST: 'Asia/Seoul', JST: 'Asia/Tokyo', CCT: 'Asia/Shanghai',
    AEST: 'Australia/Sydney', AEDT: 'Australia/Sydney', ACST: 'Australia/Adelaide', AWST: 'Australia/Perth', NZST: 'Pacific/Auckland', NZDT: 'Pacific/Auckland',
};

function _try(name) {
    try { return new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone; }
    catch { return null; }
}

function normalize(input) {
    if (input === undefined || input === null) return null;
    const raw = String(input).trim();
    if (!raw) return null;
    const s = raw.replace(/\s+/g, '_');

    if (!s.includes('/') && ABBREVIATIONS[raw.toUpperCase()]) return _try(ABBREVIATIONS[raw.toUpperCase()]);

    const direct = /^[+-]/.test(s) ? null : _try(s);
    if (direct) return direct;

    const off = raw.replace(/\s+/g, '').match(/^(?:UTC|GMT)?([+-])(\d{1,2})(?::?(\d{2}))?$/i);
    if (off) {
        const hours = Number(off[2]); const mins = Number(off[3] || 0);
        if (mins === 0 && hours <= 14 && !(off[1] === '+' && hours > 14) && !(off[1] === '-' && hours > 12)) {
            if (hours === 0) return 'UTC';
            return _try(`Etc/GMT${off[1] === '+' ? '-' : '+'}${hours}`);
        }
        const half = { '+5:30': 'Asia/Kolkata', '+5:45': 'Asia/Kathmandu', '+3:30': 'Asia/Tehran', '+4:30': 'Asia/Kabul',
                       '+6:30': 'Asia/Yangon', '+9:30': 'Australia/Adelaide', '+8:45': 'Australia/Eucla', '-3:30': 'America/St_Johns',
                       '+10:30': 'Australia/Lord_Howe', '+12:45': 'Pacific/Chatham', '-9:30': 'Pacific/Marquesas' };
        const key = `${off[1]}${hours}:${String(mins).padStart(2, '0')}`;
        return half[key] ? _try(half[key]) : null;
    }

    const abbr = ABBREVIATIONS[raw.toUpperCase()];
    return abbr ? _try(abbr) : null;
}

function _fromDisk() {
    try {
        const v = JSON.parse(fs.readFileSync('./database/variables.json', 'utf8')).TIME_ZONE;
        return normalize(v);
    } catch { return null; }
}

function _apply(tz) {
    current = tz;
    process.env.TZ = tz;
}

function init() {
    _apply(_fromDisk() || normalize(process.env.TIME_ZONE) || DEFAULT_TZ);
    return current;
}

function get() {
    return current || init();
}

function set(input) {
    const tz = normalize(input);
    if (!tz) return null;
    const changed = tz !== current;
    _apply(tz);
    if (changed) for (const fn of listeners) { try { fn(tz); } catch {} }
    return tz;
}

function onChange(fn) { listeners.push(fn); }

function label(tz = get()) {
    try {
        const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
            .formatToParts(new Date()).find((p) => p.type === 'timeZoneName');
        return part ? `${tz} (${part.value})` : tz;
    } catch { return tz; }
}

module.exports = { DEFAULT_TZ, normalize, init, get, set, onChange, label };

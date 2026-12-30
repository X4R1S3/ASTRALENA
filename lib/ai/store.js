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

const fs = require('fs');
const path = require('path');

const ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');
const FILE = path.join(ROOT, 'database', 'aichatbot.json');
const MODES = ['dm', 'group', 'tag'];

const DEFAULTS = () => ({
    enabled: false,
    modes: ['dm', 'tag'],
    customTrain: null,
    useDefault: true,
    voice: 'off',
    chats: {},
});

let cache = null;

function load() {
    if (cache) return cache;
    let data = {};
    try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {   }
    cache = { ...DEFAULTS(), ...data };
    if (!Array.isArray(cache.modes) || !cache.modes.length) cache.modes = ['dm', 'tag'];
    cache.modes = cache.modes.filter((m) => MODES.includes(m));
    if (!cache.chats || typeof cache.chats !== 'object') cache.chats = {};
    return cache;
}

function save() {
    try {
        fs.mkdirSync(path.dirname(FILE), { recursive: true });
        const tmp = FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
        fs.renameSync(tmp, FILE);
    } catch (e) { console.error('[chatbot store]', e.message); }
}

const get = () => load();
function update(fn) { fn(load()); save(); return cache; }

function parseModes(args) {
    const words = args.join(' ').toLowerCase().split(/[\s,+&/]+/).filter(Boolean);
    if (!words.length) return null;
    const set = new Set();
    for (const w of words) {
        if (w === 'all' || w === 'both') { set.add('dm'); set.add('group'); continue; }
        if (w === 'groups') { set.add('group'); continue; }
        if (w === 'dms' || w === 'pm' || w === 'private') { set.add('dm'); continue; }
        if (MODES.includes(w)) set.add(w); else return null;
    }
    return [...set];
}

function activeFor({ isGroup, chat }) {
    const s = load();
    if (!isGroup) return s.enabled && s.modes.includes('dm');
    const override = s.chats[chat];
    const on = override === true || (s.enabled && override !== false);
    if (!on) return false;
    return override === true || s.modes.includes('group') || s.modes.includes('tag');
}

module.exports = { MODES, get, update, parseModes, activeFor, FILE };

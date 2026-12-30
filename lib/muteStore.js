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


const DB = path.join(PROJECT_ROOT, 'database/muteusers.json');
const readDB = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

function _keyOf(jid) {
    if (!jid) return '';
    const digits = String(jid).replace(/:[0-9]+@/, '@').split('@')[0].replace(/[^0-9]/g, '');
    return digits ? digits + '@s.whatsapp.net' : '';
}

const _expired = (e) => !!e && !!e.expiresAt && Date.now() >= e.expiresAt;

function getMute(target) {
    const db = readDB();
    const e = db[_keyOf(target)];
    if (!e) return null;
    if (_expired(e)) { delete db[_keyOf(target)]; saveDB(db); return null; }
    return e;
}

function setMute(target, data) {
    const db = readDB();
    db[_keyOf(target)] = data;
    saveDB(db);
}

function clearMute(target) {
    const db = readDB();
    delete db[_keyOf(target)];
    saveDB(db);
}

const _chatKey = (jid, chat) => { const k = _keyOf(jid); return k && chat ? `${k}|${chat}` : ''; };

function rawChatMute(target, chat) {
    const k = _chatKey(target, chat);
    return k ? (readDB()[k] || null) : null;
}

function getChatMute(target, chat) {
    const k = _chatKey(target, chat);
    if (!k) return null;
    const db = readDB();
    const e = db[k];
    if (!e) return null;
    if (_expired(e)) { _dropEntry(db, e, k); saveDB(db); return null; }
    return e;
}

function _dropEntry(db, e, k) {
    for (const key of (e && e.keys) || [k]) delete db[key];
    delete db[k];
}

function setChatMute(targets, chat, data) {
    const list = [].concat(targets || []);
    const keys = [...new Set(list.map((t) => _chatKey(t, chat)).filter(Boolean))];
    if (!keys.length) return false;
    const db = readDB();
    for (const k of keys) db[k] = { ...data, chat, scope: 'chat', keys };
    saveDB(db);
    return true;
}

function clearChatMute(target, chat) {
    const k = _chatKey(target, chat);
    if (!k) return false;
    const db = readDB();
    const e = db[k];
    if (!e) return false;
    _dropEntry(db, e, k);
    saveDB(db);
    return true;
}

function findMute(candidates, chat) {
    const list = [].concat(candidates || []).filter(Boolean);
    if (!list.length) return null;
    const db = readDB();
    let hit = null, dirty = false;
    for (const c of list) {
        const gk = _keyOf(c);
        const ge = db[gk];
        if (ge) {
            if (_expired(ge)) { delete db[gk]; dirty = true; }
            else if (!hit) hit = ge;
        }
        const ck = _chatKey(c, chat);
        const ce = ck && db[ck];
        if (ce) {
            if (_expired(ce)) { _dropEntry(db, ce, ck); dirty = true; }
            else if (!hit) hit = ce;
        }
    }
    if (dirty) saveDB(db);
    return hit;
}

module.exports = { getMute, setMute, clearMute, getChatMute, setChatMute, clearChatMute, rawChatMute, findMute, _keyOf, readDB, saveDB };

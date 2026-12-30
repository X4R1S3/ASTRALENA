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
const { normalizeCode } = require('./countryCodes');

const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');

const DB = path.join(PROJECT_ROOT, 'database/bancountry.json');
const readDB = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

function add(groupId, code) {
    const db = readDB();
    if (!db[groupId]) db[groupId] = [];
    const clean = normalizeCode(code);
    if (!clean) return null;
    if (!db[groupId].includes(clean)) db[groupId].push(clean);
    saveDB(db);
    return clean;
}

function remove(groupId, code) {
    const db = readDB();
    if (!db[groupId]) return false;
    const clean = normalizeCode(code);
    const before = db[groupId].length;
    db[groupId] = db[groupId].filter(c => c !== clean);
    saveDB(db);
    return db[groupId].length !== before;
}

function clear(groupId) {
    const db = readDB();
    delete db[groupId];
    saveDB(db);
}

function list(groupId) {
    const db = readDB();
    return db[groupId] || [];
}

function isBanned(groupId, code) {
    const db = readDB();
    return (db[groupId] || []).includes(normalizeCode(code));
}

module.exports = { add, remove, clear, list, isBanned, readDB };

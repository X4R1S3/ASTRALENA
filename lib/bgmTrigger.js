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


const fs   = require('fs');
const path = require('path');

const DATA_DIR   = path.join(__dirname, 'bgm_data');
const AUDIO_DIR  = path.join(DATA_DIR, 'audio');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');

if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });

function mimeToExt(mime) {
    if (!mime) return 'mp4';
    if (mime.includes('ogg'))  return 'ogg';
    if (mime.includes('opus')) return 'ogg';
    if (mime.includes('mp3') || mime.includes('mpeg')) return 'mp3';
    if (mime.includes('mp4') || mime.includes('m4a')) return 'mp4';
    if (mime.includes('wav')) return 'wav';
    if (mime.includes('aac')) return 'aac';
    return 'mp4';
}

function loadIndex() {
    try {
        if (fs.existsSync(INDEX_FILE))
            return JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
    } catch {   }
    return {};
}

function saveIndex(index) {
    fs.writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2));
}


function setTrigger(word, audioBuffer, mimetype) {
    const key  = word.trim().toLowerCase();
    const ext  = mimeToExt(mimetype);
    const safe = key.replace(/[^a-z0-9_\-]/g, '_');

    const index = loadIndex();
    if (index[key]) {
        const old = path.join(AUDIO_DIR, index[key].filename || index[key]);
        if (fs.existsSync(old)) try { fs.unlinkSync(old); } catch {   }
    }

    const filename = `${safe}.${ext}`;
    fs.writeFileSync(path.join(AUDIO_DIR, filename), audioBuffer);

    index[key] = { filename, mimetype: mimetype || 'audio/mp4' };
    saveIndex(index);
    return key;
}

function delTrigger(word) {
    const key   = word.trim().toLowerCase();
    const index = loadIndex();
    if (!index[key]) return false;

    const entry    = index[key];
    const filename = typeof entry === 'string' ? entry : entry.filename;
    const filepath = path.join(AUDIO_DIR, filename);
    if (fs.existsSync(filepath)) try { fs.unlinkSync(filepath); } catch {   }

    delete index[key];
    saveIndex(index);
    return true;
}

function listTriggers() {
    return Object.keys(loadIndex());
}

function matchTrigger(text) {
    if (!text) return null;
    const lower = text.toLowerCase();
    const index = loadIndex();

    for (const word of Object.keys(index)) {
        const re = new RegExp(`(?<![a-z0-9])${escapeRegex(word)}(?![a-z0-9])`, 'i');
        if (!re.test(lower)) continue;

        const entry    = index[word];
        const filename = typeof entry === 'string' ? entry : entry.filename;
        const mimetype = typeof entry === 'string' ? 'audio/mp4' : (entry.mimetype || 'audio/mp4');
        const filepath = path.join(AUDIO_DIR, filename);

        if (fs.existsSync(filepath)) {
            return { word, audioBuffer: fs.readFileSync(filepath), mimetype };
        }
    }
    return null;
}

function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { setTrigger, delTrigger, listTriggers, matchTrigger };

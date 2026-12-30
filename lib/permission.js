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


const fs = require('fs-extra');

class Permission {
    constructor(bot) {
        this.bot = bot;
        this._groupMetaCache = new Map();
        this._ixCache = new WeakMap();
        this._GROUP_META_TTL_MS = 0;
    }

    async _getGroupMetadata(groupJid) {
        const cached = this._groupMetaCache.get(groupJid);
        if (cached && Date.now() - cached.at < this._GROUP_META_TTL_MS) {
            return cached.meta;
        }
        const fast = require('./groupMetaCache').peek(this.bot, groupJid);
        if (fast) return fast;

        let guard;
        let meta;
        try {
            meta = await Promise.race([
                require('./groupMetaCache').get(this.bot, groupJid),
                new Promise((_, reject) => {
                    guard = setTimeout(() => reject(new Error('groupMetadata timed out')), 5000);
                }),
            ]);
        } finally {
            clearTimeout(guard);
        }
        this._groupMetaCache.set(groupJid, { meta, at: Date.now() });
        return meta;
    }

    _phone(jid) {
        if (!jid) return '';
        return String(jid)
            .replace(/:[0-9]+@/, '@')
            .split('@')[0]
            .replace(/[^0-9]/g, '');
    }

    _clean(jid) {
        if (!jid) return '';
        const num = this._phone(jid);
        return num ? num + '@s.whatsapp.net' : '';
    }

    _numMatch(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        const ta = a.slice(-10), tb = b.slice(-10);
        return ta.length >= 8 && tb.length >= 8 && ta === tb;
    }

    isOwner(jid) {
        if (!jid) return false;

        const ownerRaw = (typeof this.bot.config.owner === 'object')
            ? (this.bot.config.owner.number || '')
            : (this.bot.config.owner || '');

        const ownerNum  = this._phone(ownerRaw);
        if (!ownerNum) return false;

        const senderNum = this._phone(jid);

        return senderNum === ownerNum || this._numMatch(senderNum, ownerNum);
    }

    _matchAny(storedNum, jids) {
        if (!storedNum) return false;
        return jids.some(j => {
            const n = this._phone(j);
            return n && (n === storedNum || this._numMatch(n, storedNum));
        });
    }

    isMod(...jids) {
        jids = jids.flat().filter(Boolean);
        if (jids.some(j => this.isOwner(j))) return true;
        return (this.bot.config.mods || []).some(m =>
            this._matchAny(this._phone(m), jids)
        );
    }

    isSudo(...jids) {
        jids = jids.flat().filter(Boolean);
        if (!jids.length) return false;
        if (this.isMod(jids)) return true;

        let sudoData = {};
        try { sudoData = JSON.parse(fs.readFileSync('./database/sudo.json', 'utf8')); } catch {}

        const users = Array.isArray(sudoData.users)
            ? sudoData.users
            : Object.keys(sudoData).filter(k => k !== 'users');

        if (users.some(k => this._matchAny(this._phone(k), jids))) return true;

        return (this.bot.config.sudo || []).some(s =>
            this._matchAny(this._phone(s), jids)
        );
    }

    _participantIndex(meta) {
        const parts = meta.participants;
        let ix = this._ixCache.get(meta);
        if (ix && ix.parts === parts && ix.len === parts.length) return ix;
        const exact = new Map();
        const tail = new Map();
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            const admin = p.admin === 'admin' || p.admin === 'superadmin';
            for (const raw of [p.id, p.lid, p.jid, p.phoneNumber]) {
                const n = this._phone(raw);
                if (!n) continue;
                if (!exact.has(n)) exact.set(n, { i, admin });
                if (n.length >= 8) {
                    const t = n.slice(-10);
                    if (!tail.has(t)) tail.set(t, { i, admin });
                }
            }
        }
        ix = { parts, len: parts.length, exact, tail };
        this._ixCache.set(meta, ix);
        return ix;
    }

    _lookupAdmin(meta, candidates) {
        if (!Array.isArray(meta?.participants)) return false;
        const { exact, tail } = this._participantIndex(meta);
        let best = null;
        for (const c of candidates) {
            const e = exact.get(c);
            if (e && (!best || e.i < best.i)) best = e;
            if (c.length >= 8) {
                const t = tail.get(c.slice(-10));
                if (t && (!best || t.i < best.i)) best = t;
            }
        }
        return best ? best.admin : false;
    }

    async isAdmin(groupJid, userJid, rawJid) {
        try {
            const meta = await this._getGroupMetadata(groupJid);
            const candidates = [this._phone(userJid), this._phone(rawJid)].filter(Boolean);
            if (!candidates.length) return false;
            return this._lookupAdmin(meta, candidates);
        } catch { return false; }
    }

    isBotSelf(jid) {
        if (!jid) return false;
        const num = this._phone(jid);
        if (!num) return false;
        const botCandidates = [
            this._phone(this.bot.sock?.user?.id),
            this._phone(this.bot.sock?.user?.lid),
        ].filter(Boolean);
        return botCandidates.some(c => c === num || this._numMatch(c, num));
    }

    async isBotAdmin(groupJid) {
        try {
            const meta = await this._getGroupMetadata(groupJid);
            const botCandidates = [
                this._phone(this.bot.sock.user?.id),
                this._phone(this.bot.sock.user?.lid),
            ].filter(Boolean);
            return this._lookupAdmin(meta, botCandidates);
        } catch { return false; }
    }
}

module.exports = Permission;


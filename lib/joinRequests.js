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


function cleanJid(jid) {
  return String(jid || '').replace(/:[0-9]+@/, '@');
}

function digitsOf(jid) {
  return String(jid || '').split('@')[0].replace(/\D/g, '');
}

async function resolvePhoneJid(bot, jid) {
  const clean = cleanJid(jid);
  if (clean.endsWith('@lid')) {
    try {
      const lidMap = bot?.sock?.signalRepository?.lidMapping;
      if (lidMap?.getPNForLID) {
        const pn = await lidMap.getPNForLID(clean);
        if (pn) return cleanJid(pn);
      }
    } catch (_) {}
  }
  return clean;
}

async function enrichRequests(bot, requests) {
  const out = [];
  for (const req of requests) {
    const rawJid = cleanJid(req.jid);
    const phoneJid = await resolvePhoneJid(bot, rawJid);
    out.push({ ...req, rawJid, phoneJid, digits: digitsOf(phoneJid) });
  }
  return out;
}

function findRequestByNumber(enriched, numberInput) {
  const target = String(numberInput || '').replace(/\D/g, '');
  if (!target) return null;
  return (
    enriched.find((r) => r.digits === target) ||
    enriched.find((r) => digitsOf(r.rawJid) === target) ||
    null
  );
}

module.exports = { cleanJid, digitsOf, resolvePhoneJid, enrichRequests, findRequestByNumber };
    

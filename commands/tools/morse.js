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
const { CAPTION } = require('../../lib/captionEngine');
const MAP={a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',' ':'/'};
const REV=Object.fromEntries(Object.entries(MAP).map(([k,v])=>[v,k]));
module.exports={name:'morse',alias:['morseencode','morsedecode'],category:'tools',
    reactions: { start: '🖤' },desc:'Encode or decode Morse code',execute:async(sock,m,args)=>{const mode=String(args.shift()||'').toLowerCase(), input=args.join(' ');if(!['encode','decode','enc','dec'].includes(mode)||!input)return m.reply('Usage: morse encode <text> or morse decode <code>');const out=mode==='encode'||mode==='enc'?input.toLowerCase().split('').map(c=>MAP[c]||'').filter(Boolean).join(' '):input.split(' ').map(c=>REV[c]||'?').join('');return m.reply(out);}};

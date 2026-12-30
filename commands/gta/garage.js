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

const { CATALOG, buy, user } = require('../../lib/gtaFeatures');
const { CAPTION } = require('../../lib/captionEngine');
module.exports={name:'garage',aliases:['vehicles','cars'],category:'gta',
    reactions: { start: '🥝' },description:'Buy and view vehicles',async execute(bot,m,args){const {u}=user(m.sender);if(!args[0]||args[0]==='list')return m.reply(`GARAGE\n${Object.entries(CATALOG.vehicles).map(([k,v])=>`${k}: ${v.toLocaleString()} astralena`).join('\n')}\n\nOwned: ${u.vehicles.join(', ')||'none'}`);const r=buy(m.sender,'vehicles',args[0].toLowerCase());return m.reply(r.ok?`Vehicle purchased for ${r.price.toLocaleString()} astralena.`:r.message);}};

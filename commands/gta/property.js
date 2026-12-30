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
module.exports={name:'property',aliases:['properties','house'],category:'gta',
    reactions: { start: '🍑' },description:'Buy properties',async execute(bot,m,args){const {u}=user(m.sender);if(!args[0]||args[0]==='list')return m.reply(`PROPERTIES\n${Object.entries(CATALOG.properties).map(([k,v])=>`${k}: ${v.toLocaleString()} astralena`).join('\n')}\n\nOwned: ${u.properties.join(', ')||'none'}`);const r=buy(m.sender,'properties',args[0].toLowerCase());return m.reply(r.ok?'Property purchased.':r.message);}};

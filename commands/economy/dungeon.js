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

const { CAPTION } = require('../../lib/captionEngine');
const { runAdventure } = require('../../lib/economyAdventure'); module.exports={name:'dungeon',aliases:['dungeonrun'],category:'economy',
    reactions: { start: '🐬' },execute:async(bot,m,args)=>runAdventure(m,{key:'dungeon',label:'Demon Dungeon',cost:100,reward:[1200,6500],risk:.3,xp:100,text:'The dungeon boss fell and dropped rare loot.'})};

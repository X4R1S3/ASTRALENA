const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
const { runAdventure } = require('../../lib/economyAdventure'); module.exports={name:'dungeon',aliases:['dungeonrun'],category:'economy',
    reactions: { start: '🐬' },execute:async(bot,m,args)=>runAdventure(m,{key:'dungeon',label:'Demon Dungeon',cost:100,reward:[1200,6500],risk:.3,xp:100,text:'The dungeon boss fell and dropped rare loot.'})};

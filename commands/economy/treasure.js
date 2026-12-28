const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
const { runAdventure } = require('../../lib/economyAdventure'); module.exports={name:'treasure',aliases:['treasurehunt'],category:'economy',
    reactions: { start: '⚡' },execute:async(bot,m,args)=>runAdventure(m,{key:'treasure',label:'Treasure Hunt',reward:[600,7000],risk:.3,xp:60,text:'A hidden cache was found beneath the old ruins.'})};

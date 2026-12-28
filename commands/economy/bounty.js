const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
const { runAdventure } = require('../../lib/economyAdventure'); module.exports={name:'bounty',aliases:['huntbounty'],category:'economy',
    reactions: { start: '🦋' },execute:async(bot,m,args)=>runAdventure(m,{key:'bounty',label:'Bounty Hunt',reward:[700,4200],risk:.3,xp:45,text:'Target located and bounty collected.'})};

const { CATALOG, buy, user } = require('../../lib/gtaFeatures');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
module.exports={name:'garage',aliases:['vehicles','cars'],category:'gta',
    reactions: { start: '🥝' },description:'Buy and view vehicles',async execute(bot,m,args){const {u}=user(m.sender);if(!args[0]||args[0]==='list')return m.reply(`GARAGE\n${Object.entries(CATALOG.vehicles).map(([k,v])=>`${k}: ${v.toLocaleString()} astralena`).join('\n')}\n\nOwned: ${u.vehicles.join(', ')||'none'}`);const r=buy(m.sender,'vehicles',args[0].toLowerCase());return m.reply(r.ok?`Vehicle purchased for ${r.price.toLocaleString()} astralena.`:r.message);}};

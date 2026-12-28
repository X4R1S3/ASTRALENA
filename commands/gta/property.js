const { CATALOG, buy, user } = require('../../lib/gtaFeatures');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
module.exports={name:'property',aliases:['properties','house'],category:'gta',
    reactions: { start: '🍑' },description:'Buy properties',async execute(bot,m,args){const {u}=user(m.sender);if(!args[0]||args[0]==='list')return m.reply(`PROPERTIES\n${Object.entries(CATALOG.properties).map(([k,v])=>`${k}: ${v.toLocaleString()} astralena`).join('\n')}\n\nOwned: ${u.properties.join(', ')||'none'}`);const r=buy(m.sender,'properties',args[0].toLowerCase());return m.reply(r.ok?'Property purchased.':r.message);}};

// AI command: .gpt5plus — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('gpt5plus');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
command.reactions = { start: '🤩' };
module.exports = command;

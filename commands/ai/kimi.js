// AI command: .kimi — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('kimi');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
command.reactions = { start: '😜' };
module.exports = command;

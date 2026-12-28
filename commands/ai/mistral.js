// AI command: .mistral — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('mistral');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js
command.reactions = { start: '🤔' };
module.exports = command;

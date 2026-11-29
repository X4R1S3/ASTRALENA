// AI command: .gemini — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('gemini');
command.reactions = { start: '🧐' };
module.exports = command;

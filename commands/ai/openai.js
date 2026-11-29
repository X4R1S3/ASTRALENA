// AI command: .openai — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('openai');
command.reactions = { start: '🤗' };
module.exports = command;

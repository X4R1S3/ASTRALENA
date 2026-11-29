// AI command: .llama — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('llama');
command.reactions = { start: '🤪' };
module.exports = command;

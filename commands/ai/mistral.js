// AI command: .mistral — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('mistral');
command.reactions = { start: '🤔' };
module.exports = command;

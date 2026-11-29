// AI command: .gpt5plus — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('gpt5plus');
command.reactions = { start: '🤩' };
module.exports = command;

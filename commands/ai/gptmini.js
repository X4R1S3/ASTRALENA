// AI command: .gptmini — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('gptmini');
command.reactions = { start: '😍' };
module.exports = command;

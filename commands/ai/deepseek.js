// AI command: .deepseek — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('deepseek');
command.reactions = { start: '🤓' };
module.exports = command;

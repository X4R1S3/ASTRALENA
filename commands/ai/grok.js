// AI command: .grok — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('grok');
command.reactions = { start: '😋' };
module.exports = command;

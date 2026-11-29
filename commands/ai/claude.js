// AI command: .claude — see lib/ai/models.js to change the model behind it.
const command = require('../../lib/ai/makeCommand')('claude');
command.reactions = { start: '😎' };
module.exports = command;

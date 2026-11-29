'use strict';

const { makeGfxCommand } = require('../../lib/gfxCommand');

module.exports = makeGfxCommand({ n: 7, name: 'gfx7', aliases: [] });

module.exports.reactions = { start: '🕹️' };

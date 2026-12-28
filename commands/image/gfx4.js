'use strict';

const { makeGfxCommand } = require('../../lib/gfxCommand');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeGfxCommand({ n: 4, name: 'gfx4', aliases: [] });

module.exports.reactions = { start: '🏆' };

'use strict';

const { makeGfxCommand } = require('../../lib/gfxCommand');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeGfxCommand({ n: 1, name: 'gfx', aliases: ['gfx1'] });

module.exports.reactions = { start: '⚽' };

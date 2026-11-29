'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');

module.exports = makeAnimeGfxCommand({ n: 7, name: 'agfx7', aliases: [] });

module.exports.reactions = { start: '🍫' };

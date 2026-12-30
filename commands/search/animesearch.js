/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

const axios = require('axios');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'animesearch',
    aliases: ['anisearch', 'findanime'],
    category: 'anime',
    reactions: { start: '🚲' },
    description: 'Search for anime information using AniList.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const searchQuery = args.join(' ').trim();
        
        if (!searchQuery) {
            return await m.reply(`Usage: ${prefix}animesearch <title>\nExample: ${prefix}animesearch cowboy bebop`);
        }

        try {
            await m.reply(`🔍 Searching AniList for: *${searchQuery}*...`);

            const graphqlQuery = `
            query ($search: String) {
              Media (search: $search, type: ANIME, sort: SEARCH_MATCH) {
                title {
                  romaji
                  english
                }
                status
                episodes
                genres
                averageScore
                description(asHtml: false)
                coverImage {
                  large
                }
                siteUrl
              }
            }
            `;

            const res = await axios.post('https://graphql.anilist.co', {
                query: graphqlQuery,
                variables: { search: searchQuery }
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                timeout: 10000
            });

            const anime = res.data?.data?.Media;

            if (!anime) {
                return await m.reply(`❌ No results found for "${searchQuery}".`);
            }

            const title = anime.title.english || anime.title.romaji || 'Unknown Title';
            const altTitle = anime.title.english && anime.title.romaji && anime.title.english !== anime.title.romaji 
                ? `_(${anime.title.romaji})_` 
                : '';
                
            const status = anime.status ? anime.status.replace(/_/g, ' ') : 'N/A';
            const episodes = anime.episodes || 'Unknown';
            const score = anime.averageScore ? `${anime.averageScore}/100` : 'N/A';
            const genres = anime.genres && anime.genres.length > 0 ? anime.genres.join(', ') : 'N/A';
            
            let description = anime.description || 'No description available.';
            description = description.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>?/gm, ''); 
            if (description.length > 300) description = description.slice(0, 297) + '...';

            const text = 
                `*🎬 ${title}*\n${altTitle}\n\n` +
                `*Status:* ${status}\n` +
                `*Episodes:* ${episodes}\n` +
                `*Score:* ${score}\n` +
                `*Genres:* ${genres}\n\n` +
                `*Synopsis:*\n${description}\n\n` +
                `🔗 *Link:* ${anime.siteUrl}`;

            if (anime.coverImage && anime.coverImage.large) {
                await bot.sendMessage(m.chat, {
                    image: { url: anime.coverImage.large },
                    caption: text
                }, { quoted: m });
            } else {
                await m.reply(text);
            }

        } catch (err) {
            console.error('[ANIMESEARCH ERROR]', err.message);
            
            if (err.response?.status === 404) {
                return await m.reply(`❌ No results found for "${searchQuery}". Please check your spelling.`);
            }
            
            await m.reply('❌ Failed to fetch anime data. Please try again later.');
        }
    }
};

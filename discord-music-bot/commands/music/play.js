const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { useMainPlayer, QueryType } = require('discord-player');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Play music from YouTube')
        .addStringOption(option =>
            option
                .setName('query')
                .setDescription('Song name, artist, YouTube URL, or playlist URL')
                .setRequired(true)
                .setAutocomplete(true)
        )
        .addBooleanOption(option =>
            option
                .setName('skip')
                .setDescription('Skip the current song and play this one immediately')
                .setRequired(false)
        )
        .addBooleanOption(option =>
            option
                .setName('search')
                .setDescription('Show search results to choose from (default: false)')
                .setRequired(false)
        ),

    category: 'Music',
    cooldown: 3,

    async execute(interaction, client) {
        const logger = client.logger;
        const utils = client.utils;
        const config = client.config;
        const player = useMainPlayer();

        try {
            await interaction.deferReply();

            const query = interaction.options.getString('query');
            const shouldSkip = interaction.options.getBoolean('skip') || false;
            const showSearch = interaction.options.getBoolean('search') || false;
            
            const member = interaction.member;
            const voiceChannel = member.voice.channel;

            // Check if user is in a voice channel
            if (!voiceChannel) {
                const embed = utils.createErrorEmbed(
                    'Voice Channel Required',
                    'You need to be in a voice channel to play music!'
                );
                return await interaction.editReply({ embeds: [embed] });
            }

            // Check bot permissions
            const permissions = voiceChannel.permissionsFor(interaction.guild.members.me);
            if (!permissions.has(['Connect', 'Speak'])) {
                const embed = utils.createErrorEmbed(
                    'Insufficient Permissions',
                    'I need permissions to connect and speak in your voice channel!'
                );
                return await interaction.editReply({ embeds: [embed] });
            }

            // Check if it's a YouTube URL or search query
            const isYouTubeURL = utils.isValidYouTubeURL(query);
            const isPlaylist = utils.isYouTubePlaylist(query);

            let searchResults;

            // Handle different query types
            if (isYouTubeURL && !showSearch) {
                // Direct URL play
                await playTrack(interaction, client, player, query, shouldSkip, voiceChannel);
            } else {
                // Search for tracks
                try {
                    searchResults = await player.search(query, {
                        requestedBy: interaction.user,
                        searchEngine: QueryType.YOUTUBE_SEARCH
                    });

                    if (!searchResults.hasTracks()) {
                        const embed = utils.createErrorEmbed(
                            'No Results',
                            `No results found for: **${query}**`
                        );
                        return await interaction.editReply({ embeds: [embed] });
                    }

                    // If showSearch is true or ambiguous query, show selection menu
                    if (showSearch || (!isYouTubeURL && searchResults.tracks.length > 1)) {
                        await showSearchResults(interaction, client, searchResults.tracks.slice(0, 10), query);
                    } else {
                        // Play the first result
                        await playTrack(interaction, client, player, searchResults.tracks[0], shouldSkip, voiceChannel);
                    }

                } catch (error) {
                    logger.error_detailed(error, {
                        context: 'Music search',
                        query: query,
                        user: interaction.user.id,
                        guild: interaction.guild.id
                    });

                    const embed = utils.createErrorEmbed(
                        'Search Error',
                        'An error occurred while searching for music. Please try again.'
                    );
                    return await interaction.editReply({ embeds: [embed] });
                }
            }

            // Update user's search history
            try {
                await client.database.addSearchHistory(
                    interaction.user.id,
                    interaction.guild.id,
                    query,
                    searchResults?.tracks?.length || 1
                );
            } catch (error) {
                // Non-critical error, just log it
                logger.warn('Failed to update search history', error.message);
            }

        } catch (error) {
            logger.error_detailed(error, {
                context: 'Play command execution',
                user: interaction.user.id,
                guild: interaction.guild.id
            });

            const embed = utils.createErrorEmbed(
                'Command Error',
                'An error occurred while processing your request.'
            );

            if (interaction.deferred) {
                await interaction.editReply({ embeds: [embed] });
            } else {
                await interaction.reply({ embeds: [embed] });
            }
        }
    },

    async autocomplete(interaction, client) {
        const focusedValue = interaction.options.getFocused();
        
        if (focusedValue.length < 2) {
            return await interaction.respond([]);
        }

        try {
            // Get user's search history for suggestions
            const searchHistory = await client.database.getSearchHistory(interaction.user.id, 5);
            const suggestions = [];

            // Add search history suggestions
            for (const entry of searchHistory) {
                if (entry.query.toLowerCase().includes(focusedValue.toLowerCase())) {
                    suggestions.push({
                        name: `🕒 ${entry.query}`,
                        value: entry.query
                    });
                }
            }

            // Add trending/popular suggestions
            const popularSuggestions = [
                'trending music 2024',
                'lofi hip hop',
                'pop music',
                'rock music',
                'electronic music'
            ];

            for (const suggestion of popularSuggestions) {
                if (suggestion.toLowerCase().includes(focusedValue.toLowerCase())) {
                    suggestions.push({
                        name: `🔥 ${suggestion}`,
                        value: suggestion
                    });
                }
            }

            // Limit to 25 suggestions (Discord limit)
            await interaction.respond(suggestions.slice(0, 25));

        } catch (error) {
            client.logger.warn('Autocomplete error', error.message);
            await interaction.respond([]);
        }
    }
};

async function playTrack(interaction, client, player, track, shouldSkip, voiceChannel) {
    const utils = client.utils;
    const logger = client.logger;

    try {
        const queue = player.nodes.create(interaction.guild, {
            metadata: {
                channel: interaction.channel,
                client: interaction.guild.members.me,
                requestedBy: interaction.user
            },
            selfDeaf: true,
            volume: client.config.player.defaultVolume,
            leaveOnEmpty: true,
            leaveOnEmptyCooldown: 30000,
            leaveOnEnd: true,
            leaveOnEndCooldown: client.config.player.autoDisconnectTime
        });

        // Connect to voice channel if not connected
        if (!queue.connection) {
            await queue.connect(voiceChannel);
        }

        // Add track to queue
        const result = await player.play(voiceChannel, track, {
            requestedBy: interaction.user,
            nodeOptions: {
                metadata: {
                    channel: interaction.channel,
                    client: interaction.guild.members.me,
                    requestedBy: interaction.user
                }
            }
        });

        // Handle different result types
        if (result.playlist) {
            const embed = utils.createSuccessEmbed(
                'Playlist Added',
                `Added **${result.playlist.tracks.length}** tracks from playlist **${result.playlist.title}** to the queue.`
            );
            embed.setThumbnail(result.playlist.thumbnail);
            
            await interaction.editReply({ embeds: [embed] });
        } else {
            const track = result.track;
            
            if (result.searchResult.tracks.length === 1) {
                const embed = utils.createSuccessEmbed(
                    shouldSkip ? 'Now Playing' : 'Added to Queue',
                    `**[${track.title}](${track.url})**\nby ${track.author}`
                );
                embed.setThumbnail(track.thumbnail);
                embed.addFields(
                    { name: 'Duration', value: utils.formatDuration(track.durationMS), inline: true },
                    { name: 'Position in Queue', value: `${queue.tracks.data.length}`, inline: true }
                );

                await interaction.editReply({ embeds: [embed] });
            }
        }

        // Skip current track if requested
        if (shouldSkip && queue.isPlaying()) {
            queue.node.skip();
        }

        logger.music('Track/playlist added', result.track || result.playlist, interaction.user, interaction.guild);

    } catch (error) {
        logger.error_detailed(error, {
            context: 'Track playing',
            track: typeof track === 'string' ? track : track?.title,
            user: interaction.user.id,
            guild: interaction.guild.id
        });

        const embed = utils.createErrorEmbed(
            'Playback Error',
            'Failed to play the requested track. Please try again.'
        );
        await interaction.editReply({ embeds: [embed] });
    }
}

async function showSearchResults(interaction, client, tracks, query) {
    const utils = client.utils;

    try {
        const { embed, components } = utils.createSearchEmbed(tracks, query);
        
        // Store search results temporarily (in a real bot, use a cache like Redis)
        client.searchResults = client.searchResults || new Map();
        client.searchResults.set(interaction.user.id, {
            tracks: tracks,
            timestamp: Date.now()
        });

        await interaction.editReply({ 
            embeds: [embed], 
            components: components 
        });

        // Clean up search results after 30 seconds
        setTimeout(() => {
            if (client.searchResults.has(interaction.user.id)) {
                client.searchResults.delete(interaction.user.id);
            }
        }, 30000);

    } catch (error) {
        client.logger.error_detailed(error, {
            context: 'Showing search results',
            query: query,
            user: interaction.user.id
        });

        const embed = utils.createErrorEmbed(
            'Display Error',
            'Failed to display search results. Please try again.'
        );
        await interaction.editReply({ embeds: [embed] });
    }
}

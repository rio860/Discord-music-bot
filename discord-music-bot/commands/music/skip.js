const { SlashCommandBuilder } = require('discord.js');
const { useMainPlayer } = require('discord-player');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skip the current track or vote to skip')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of tracks to skip (default: 1)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(10)
        ),

    category: 'Music',
    cooldown: 3,

    async execute(interaction, client) {
        const logger = client.logger;
        const utils = client.utils;
        const config = client.config;
        const player = useMainPlayer();

        try {
            const queue = player.nodes.get(interaction.guild.id);
            
            if (!queue || !queue.isPlaying()) {
                const embed = utils.createWarningEmbed(
                    'No Music Playing',
                    'There is no music currently playing in this server.'
                );
                return await interaction.reply({ embeds: [embed] });
            }

            const member = interaction.member;
            const voiceChannel = member.voice.channel;
            const botVoiceChannel = interaction.guild.members.me?.voice?.channel;

            // Check if user is in voice channel
            if (!voiceChannel) {
                const embed = utils.createErrorEmbed(
                    'Voice Channel Required',
                    'You need to be in a voice channel to skip tracks.'
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Check if user is in the same voice channel as the bot
            if (botVoiceChannel && voiceChannel.id !== botVoiceChannel.id) {
                const embed = utils.createErrorEmbed(
                    'Different Voice Channel',
                    `You need to be in <#${botVoiceChannel.id}> to skip tracks.`
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            const skipAmount = interaction.options.getInteger('amount') || 1;
            const guildSettings = await client.database.getGuildSettings(interaction.guild.id);
            const hasDJPermissions = utils.hasDJPermissions(member, guildSettings);

            // If user has DJ permissions, skip immediately
            if (hasDJPermissions) {
                await performSkip(interaction, queue, skipAmount, utils, logger);
                return;
            }

            // Check if vote skip is enabled
            if (!config.voteSkip.enabled) {
                const embed = utils.createErrorEmbed(
                    'Insufficient Permissions',
                    'You need DJ permissions to skip tracks, or vote skip must be enabled.'
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Handle vote skip
            await handleVoteSkip(interaction, queue, voiceChannel, skipAmount, client);

        } catch (error) {
            logger.error_detailed(error, {
                context: 'Skip command execution',
                user: interaction.user.id,
                guild: interaction.guild.id
            });

            const embed = utils.createErrorEmbed(
                'Command Error',
                'An error occurred while trying to skip.'
            );

            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }
};

async function performSkip(interaction, queue, skipAmount, utils, logger) {
    const currentTrack = queue.currentTrack;
    
    if (skipAmount === 1) {
        if (queue.tracks.data.length === 0) {
            const embed = utils.createWarningEmbed(
                'Queue Empty',
                'There are no more tracks in the queue to skip to.'
            );
            return await interaction.reply({ embeds: [embed] });
        }

        queue.node.skip();
        
        const embed = utils.createSuccessEmbed(
            'Track Skipped',
            `Skipped **[${currentTrack.title}](${currentTrack.url})**`
        );
        
        if (queue.currentTrack) {
            embed.addFields({
                name: 'Now Playing',
                value: `**[${queue.currentTrack.title}](${queue.currentTrack.url})**`,
                inline: false
            });
        }

        await interaction.reply({ embeds: [embed] });
        
    } else {
        // Skip multiple tracks
        const skippedTracks = [];
        let actualSkipped = 0;
        
        // Add current track to skipped list
        if (currentTrack) {
            skippedTracks.push(currentTrack.title);
            actualSkipped++;
        }
        
        // Skip additional tracks from queue
        for (let i = 1; i < skipAmount && queue.tracks.data.length > 0; i++) {
            const track = queue.tracks.data[0];
            skippedTracks.push(track.title);
            queue.tracks.remove(0);
            actualSkipped++;
        }
        
        // Skip the current track
        if (queue.currentTrack) {
            queue.node.skip();
        }
        
        const embed = utils.createSuccessEmbed(
            'Multiple Tracks Skipped',
            `Skipped ${actualSkipped} track(s):\n${skippedTracks.map(title => `• ${title}`).join('\n')}`
        );
        
        await interaction.reply({ embeds: [embed] });
    }

    logger.command('skip', interaction.user, interaction.guild, { 
        skipAmount: skipAmount,
        trackTitle: currentTrack?.title
    });
}

async function handleVoteSkip(interaction, queue, voiceChannel, skipAmount, client) {
    const utils = client.utils;
    const config = client.config;
    const logger = client.logger;

    // Initialize vote skip data if it doesn't exist
    if (!queue.metadata.voteSkip) {
        queue.metadata.voteSkip = {
            votes: new Set(),
            requiredVotes: 0
        };
    }

    const voteSkipData = queue.metadata.voteSkip;
    const userId = interaction.user.id;

    // Check if user already voted
    if (voteSkipData.votes.has(userId)) {
        const embed = utils.createWarningEmbed(
            'Already Voted',
            'You have already voted to skip this track.'
        );
        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // Add user's vote
    voteSkipData.votes.add(userId);

    // Calculate required votes (percentage of non-bot members in voice channel)
    const nonBotMembers = voiceChannel.members.filter(member => !member.user.bot);
    const requiredVotes = Math.ceil(nonBotMembers.size * config.voteSkip.threshold);
    voteSkipData.requiredVotes = requiredVotes;

    const currentVotes = voteSkipData.votes.size;

    if (currentVotes >= requiredVotes) {
        // Enough votes to skip
        voteSkipData.votes.clear(); // Reset votes
        await performSkip(interaction, queue, skipAmount, utils, logger);
    } else {
        // Not enough votes yet
        const embed = utils.createEmbed({
            color: 'warning',
            title: `${config.emojis.warning} Vote Skip`,
            description: `Vote registered! **${currentVotes}/${requiredVotes}** votes needed to skip.`,
            fields: [
                {
                    name: 'Current Track',
                    value: `**[${queue.currentTrack.title}](${queue.currentTrack.url})**`,
                    inline: false
                },
                {
                    name: 'Voters',
                    value: Array.from(voteSkipData.votes).map(id => `<@${id}>`).join(', '),
                    inline: false
                }
            ]
        });

        await interaction.reply({ embeds: [embed] });

        logger.info('Vote skip registered', {
            user: interaction.user.id,
            guild: interaction.guild.id,
            currentVotes: currentVotes,
            requiredVotes: requiredVotes,
            track: queue.currentTrack?.title
        });
    }
}

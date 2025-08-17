const { Events, InteractionType } = require('discord.js');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {
        const logger = client.logger;
        const utils = client.utils;

        try {
            // Handle different interaction types
            if (interaction.type === InteractionType.ApplicationCommand) {
                await handleSlashCommand(interaction, client);
            } else if (interaction.type === InteractionType.MessageComponent) {
                await handleMessageComponent(interaction, client);
            } else if (interaction.type === InteractionType.ApplicationCommandAutocomplete) {
                await handleAutocomplete(interaction, client);
            }
        } catch (error) {
            logger.error_detailed(error, {
                context: 'Interaction handling',
                interactionType: interaction.type,
                user: interaction.user?.id,
                guild: interaction.guild?.id
            });

            const errorEmbed = utils.createErrorEmbed(
                'Interaction Error',
                'An error occurred while processing your interaction.'
            );

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
            }
        }
    }
};

async function handleSlashCommand(interaction, client) {
    // Use the command execution helper from the main client
    await client.executeCommand(interaction);
}

async function handleMessageComponent(interaction, client) {
    const logger = client.logger;
    const utils = client.utils;

    // Handle button interactions
    if (interaction.isButton()) {
        await handleButtonInteraction(interaction, client);
    }
    // Handle select menu interactions
    else if (interaction.isStringSelectMenu()) {
        await handleSelectMenuInteraction(interaction, client);
    }
}

async function handleButtonInteraction(interaction, client) {
    const logger = client.logger;
    const utils = client.utils;
    const customId = interaction.customId;

    // Get the queue for this guild
    const queue = client.player.nodes.get(interaction.guild.id);

    // Check if user is in voice channel for music controls
    if (customId.startsWith('music_') || customId.startsWith('volume_')) {
        const member = interaction.guild.members.cache.get(interaction.user.id);
        const voiceChannel = member?.voice?.channel;

        if (!voiceChannel) {
            const embed = utils.createErrorEmbed(
                'Voice Channel Required',
                'You need to be in a voice channel to use music controls.'
            );
            return await interaction.reply({ embeds: [embed], ephemeral: true });
        }

        if (!queue) {
            const embed = utils.createErrorEmbed(
                'No Music Playing',
                'There is no music currently playing in this server.'
            );
            return await interaction.reply({ embeds: [embed], ephemeral: true });
        }

        // Check if user is in the same voice channel as the bot
        const botVoiceChannel = interaction.guild.members.me?.voice?.channel;
        if (botVoiceChannel && voiceChannel.id !== botVoiceChannel.id) {
            const embed = utils.createErrorEmbed(
                'Different Voice Channel',
                `You need to be in <#${botVoiceChannel.id}> to control the music.`
            );
            return await interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }

    // Handle different button interactions
    switch (customId) {
        case 'music_playpause':
            await handlePlayPause(interaction, queue, utils);
            break;
        case 'music_stop':
            await handleStop(interaction, queue, utils);
            break;
        case 'music_skip':
            await handleSkip(interaction, queue, utils);
            break;
        case 'music_previous':
            await handlePrevious(interaction, queue, utils);
            break;
        case 'music_shuffle':
            await handleShuffle(interaction, queue, utils);
            break;
        case 'volume_up':
            await handleVolumeUp(interaction, queue, utils);
            break;
        case 'volume_down':
            await handleVolumeDown(interaction, queue, utils);
            break;
        case 'volume_mute':
            await handleVolumeMute(interaction, queue, utils);
            break;
        default:
            logger.warn(`Unknown button interaction: ${customId}`);
    }
}

async function handleSelectMenuInteraction(interaction, client) {
    const logger = client.logger;
    const utils = client.utils;
    const customId = interaction.customId;

    if (customId === 'search_select') {
        await handleSearchSelect(interaction, client);
    }
}

// Music control handlers
async function handlePlayPause(interaction, queue, utils) {
    if (queue.node.isPaused()) {
        queue.node.resume();
        const embed = utils.createSuccessEmbed('Resumed', 'Music has been resumed.');
        await interaction.reply({ embeds: [embed], ephemeral: true });
    } else {
        queue.node.pause();
        const embed = utils.createSuccessEmbed('Paused', 'Music has been paused.');
        await interaction.reply({ embeds: [embed], ephemeral: true });
    }
}

async function handleStop(interaction, queue, utils) {
    queue.delete();
    const embed = utils.createSuccessEmbed('Stopped', 'Music has been stopped and queue cleared.');
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleSkip(interaction, queue, utils) {
    if (queue.tracks.data.length === 0) {
        const embed = utils.createWarningEmbed('Queue Empty', 'There are no more tracks in the queue.');
        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    queue.node.skip();
    const embed = utils.createSuccessEmbed('Skipped', 'Current track has been skipped.');
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handlePrevious(interaction, queue, utils) {
    if (!queue.history.previousTrack) {
        const embed = utils.createWarningEmbed('No Previous Track', 'There is no previous track to play.');
        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    await queue.history.back();
    const embed = utils.createSuccessEmbed('Previous Track', 'Playing the previous track.');
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleShuffle(interaction, queue, utils) {
    if (queue.tracks.data.length === 0) {
        const embed = utils.createWarningEmbed('Queue Empty', 'There are no tracks to shuffle.');
        return await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    queue.tracks.shuffle();
    const embed = utils.createSuccessEmbed('Shuffled', `Shuffled ${queue.tracks.data.length} tracks.`);
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

// Volume control handlers
async function handleVolumeUp(interaction, queue, utils) {
    const currentVolume = queue.node.volume;
    const newVolume = Math.min(currentVolume + 10, 100);
    
    queue.node.setVolume(newVolume);
    const embed = utils.createSuccessEmbed('Volume Up', `Volume set to ${newVolume}%.`);
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleVolumeDown(interaction, queue, utils) {
    const currentVolume = queue.node.volume;
    const newVolume = Math.max(currentVolume - 10, 0);
    
    queue.node.setVolume(newVolume);
    const embed = utils.createSuccessEmbed('Volume Down', `Volume set to ${newVolume}%.`);
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleVolumeMute(interaction, queue, utils) {
    const currentVolume = queue.node.volume;
    
    if (currentVolume === 0) {
        queue.node.setVolume(50);
        const embed = utils.createSuccessEmbed('Unmuted', 'Volume set to 50%.');
        await interaction.reply({ embeds: [embed], ephemeral: true });
    } else {
        queue.node.setVolume(0);
        const embed = utils.createSuccessEmbed('Muted', 'Volume set to 0%.');
        await interaction.reply({ embeds: [embed], ephemeral: true });
    }
}

// Search selection handler
async function handleSearchSelect(interaction, client) {
    const utils = client.utils;
    const selectedValue = interaction.values[0];
    const resultIndex = parseInt(selectedValue.split('_')[2]);

    // Get the search results from the message (this is a simplified approach)
    // In a production bot, you'd want to store search results temporarily
    const embed = utils.createSuccessEmbed(
        'Selection Received',
        `Selected option ${resultIndex + 1}. Processing your selection...`
    );
    
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleAutocomplete(interaction, client) {
    const command = client.commands.get(interaction.commandName);
    
    if (!command || !command.autocomplete) {
        return;
    }

    try {
        await command.autocomplete(interaction, client);
    } catch (error) {
        client.logger.error_detailed(error, {
            context: `Autocomplete for command: ${interaction.commandName}`,
            user: interaction.user.id,
            guild: interaction.guild?.id
        });
    }
}

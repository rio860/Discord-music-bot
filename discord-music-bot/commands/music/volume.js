const { SlashCommandBuilder } = require('discord.js');
const { useMainPlayer } = require('discord-player');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('volume')
        .setDescription('Set or view the current volume')
        .addIntegerOption(option =>
            option
                .setName('level')
                .setDescription('Volume level (0-100)')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(100)
        ),

    category: 'Music',
    cooldown: 2,

    async execute(interaction, client) {
        const logger = client.logger;
        const utils = client.utils;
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
                    'You need to be in a voice channel to control the volume.'
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Check if user is in the same voice channel as the bot
            if (botVoiceChannel && voiceChannel.id !== botVoiceChannel.id) {
                const embed = utils.createErrorEmbed(
                    'Different Voice Channel',
                    `You need to be in <#${botVoiceChannel.id}> to control the volume.`
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            const volumeLevel = interaction.options.getInteger('level');
            const currentVolume = queue.node.volume;

            // If no volume specified, show current volume
            if (volumeLevel === null) {
                const embed = utils.createEmbed({
                    color: 'info',
                    title: `${client.config.emojis.volume} Current Volume`,
                    description: `Volume is currently set to **${currentVolume}%**`,
                    fields: [
                        {
                            name: 'Volume Bar',
                            value: createVolumeBar(currentVolume),
                            inline: false
                        }
                    ]
                });

                const volumeControls = utils.createVolumeControls(currentVolume);
                
                return await interaction.reply({ 
                    embeds: [embed],
                    components: [volumeControls]
                });
            }

            // Check DJ permissions for volume changes
            const guildSettings = await client.database.getGuildSettings(interaction.guild.id);
            if (!utils.hasDJPermissions(member, guildSettings)) {
                const embed = utils.createErrorEmbed(
                    'Insufficient Permissions',
                    'You need DJ permissions to change the volume.'
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Set the new volume
            queue.node.setVolume(volumeLevel);

            const embed = utils.createSuccessEmbed(
                'Volume Updated',
                `Volume has been set to **${volumeLevel}%**`
            );

            embed.addFields({
                name: 'Volume Bar',
                value: createVolumeBar(volumeLevel),
                inline: false
            });

            // Add volume emoji based on level
            let volumeEmoji = client.config.emojis.volume;
            if (volumeLevel === 0) {
                volumeEmoji = client.config.emojis.mute;
            } else if (volumeLevel < 30) {
                volumeEmoji = '🔈';
            } else if (volumeLevel < 70) {
                volumeEmoji = '🔉';
            } else {
                volumeEmoji = '🔊';
            }

            embed.setTitle(`${volumeEmoji} Volume Updated`);

            const volumeControls = utils.createVolumeControls(volumeLevel);

            await interaction.reply({ 
                embeds: [embed],
                components: [volumeControls]
            });

            logger.command('volume', interaction.user, interaction.guild, {
                previousVolume: currentVolume,
                newVolume: volumeLevel
            });

        } catch (error) {
            logger.error_detailed(error, {
                context: 'Volume command execution',
                user: interaction.user.id,
                guild: interaction.guild.id
            });

            const embed = utils.createErrorEmbed(
                'Command Error',
                'An error occurred while setting the volume.'
            );

            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }
};

function createVolumeBar(volume) {
    const barLength = 20;
    const filledLength = Math.round((volume / 100) * barLength);
    const emptyLength = barLength - filledLength;
    
    const filledBar = '█'.repeat(filledLength);
    const emptyBar = '░'.repeat(emptyLength);
    
    return `\`${filledBar}${emptyBar}\` ${volume}%`;
}

const { SlashCommandBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const { useMainPlayer } = require('discord-player');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the current music queue')
        .addIntegerOption(option =>
            option
                .setName('page')
                .setDescription('Page number to view')
                .setRequired(false)
                .setMinValue(1)
        ),

    category: 'Queue',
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

            const requestedPage = interaction.options.getInteger('page') || 1;
            const pageSize = client.config.player.queuePageSize;
            const totalTracks = queue.tracks.data.length;
            const totalPages = Math.ceil(totalTracks / pageSize) || 1;

            // Validate page number
            if (requestedPage > totalPages) {
                const embed = utils.createWarningEmbed(
                    'Invalid Page',
                    `Page ${requestedPage} doesn't exist. There are only ${totalPages} page(s).`
                );
                return await interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Create queue embed
            const embed = utils.createQueueEmbed(queue, requestedPage);

            // Create navigation buttons if multiple pages
            let components = [];
            if (totalPages > 1) {
                const row = new ActionRowBuilder();

                // Previous page button
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`queue_page_${requestedPage - 1}`)
                        .setLabel('Previous')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('⬅️')
                        .setDisabled(requestedPage === 1)
                );

                // Page info
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('queue_page_info')
                        .setLabel(`${requestedPage}/${totalPages}`)
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true)
                );

                // Next page button
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`queue_page_${requestedPage + 1}`)
                        .setLabel('Next')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('➡️')
                        .setDisabled(requestedPage === totalPages)
                );

                components.push(row);
            }

            // Add queue control buttons
            const controlRow = new ActionRowBuilder();
            
            controlRow.addComponents(
                new ButtonBuilder()
                    .setCustomId('queue_clear')
                    .setLabel('Clear Queue')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('🗑️')
            );

            controlRow.addComponents(
                new ButtonBuilder()
                    .setCustomId('queue_shuffle')
                    .setLabel('Shuffle')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('🔀')
                    .setDisabled(totalTracks === 0)
            );

            controlRow.addComponents(
                new ButtonBuilder()
                    .setCustomId('queue_loop')
                    .setLabel(queue.repeatMode === 0 ? 'Loop Off' : queue.repeatMode === 1 ? 'Loop Track' : 'Loop Queue')
                    .setStyle(queue.repeatMode === 0 ? ButtonStyle.Secondary : ButtonStyle.Primary)
                    .setEmoji('🔁')
            );

            components.push(controlRow);

            await interaction.reply({ 
                embeds: [embed], 
                components: components 
            });

            logger.command('queue', interaction.user, interaction.guild, { 
                page: requestedPage,
                totalTracks: totalTracks 
            });

        } catch (error) {
            logger.error_detailed(error, {
                context: 'Queue command execution',
                user: interaction.user.id,
                guild: interaction.guild.id
            });

            const embed = utils.createErrorEmbed(
                'Command Error',
                'An error occurred while showing the queue.'
            );

            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }
};

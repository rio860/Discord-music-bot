module.exports = {
    name: 'playerError',
    async execute(queue, error, client) {
        const logger = client.logger;
        const utils = client.utils;

        try {
            logger.error_detailed(error, {
                context: 'Player error',
                guild: queue.guild.id,
                track: queue.currentTrack?.title
            });

            // Send error message to text channel
            const textChannel = queue.metadata?.channel;
            if (textChannel) {
                const embed = utils.createErrorEmbed(
                    'Playback Error',
                    `An error occurred while playing music: ${error.message}\n\nTrying to continue with the next track...`
                );

                await textChannel.send({ embeds: [embed] });
            }

            // Try to skip to the next track if there is one
            if (queue.tracks.data.length > 0) {
                try {
                    queue.node.skip();
                    logger.info('Skipped to next track after error', {
                        guild: queue.guild.id,
                        nextTrack: queue.tracks.data[0]?.title
                    });
                } catch (skipError) {
                    logger.error_detailed(skipError, {
                        context: 'Failed to skip after player error',
                        guild: queue.guild.id
                    });
                }
            }

        } catch (handlingError) {
            logger.error_detailed(handlingError, {
                context: 'Error handling player error',
                originalError: error.message,
                guild: queue.guild.id
            });
        }
    }
};

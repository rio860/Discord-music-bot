module.exports = {
    name: 'playerStart',
    async execute(queue, track, client) {
        const logger = client.logger;
        const utils = client.utils;

        try {
            // Log track start
            logger.music('Track started', track, { id: queue.requestedBy?.id }, { id: queue.guild.id });

            // Create now playing embed with controls
            const embed = utils.createMusicEmbed(track, queue);
            const musicControls = utils.createMusicControls(queue);
            const volumeControls = utils.createVolumeControls(queue.node.volume);

            // Add progress bar to embed
            if (track.durationMS && track.durationMS > 0) {
                embed.addFields({
                    name: 'Progress',
                    value: utils.createProgressBar(queue),
                    inline: false
                });
            }

            // Send to the text channel where the command was used
            const textChannel = queue.metadata?.channel;
            if (textChannel) {
                const message = await textChannel.send({
                    embeds: [embed],
                    components: [musicControls, volumeControls]
                });

                // Store the message for potential updates
                queue.metadata.nowPlayingMessage = message;

                // Auto-delete the message when the track ends (optional)
                setTimeout(async () => {
                    try {
                        if (message && message.deletable) {
                            await message.delete();
                        }
                    } catch (error) {
                        // Message might already be deleted, ignore error
                    }
                }, track.durationMS || 300000); // Delete after track ends or 5 minutes
            }

            // Update user's search history (if they requested the track)
            if (track.requestedBy) {
                try {
                    await client.database.addSearchHistory(
                        track.requestedBy.id,
                        queue.guild.id,
                        track.title,
                        1
                    );
                } catch (error) {
                    logger.warn('Failed to update search history', error.message);
                }
            }

        } catch (error) {
            logger.error_detailed(error, {
                context: 'Player start event',
                track: track.title,
                guild: queue.guild.id
            });
        }
    }
};

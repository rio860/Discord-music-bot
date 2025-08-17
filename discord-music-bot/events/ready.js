const { Events, ActivityType } = require('discord.js');
const { version } = require('../package.json');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        const logger = client.logger;
        const config = client.config;

        try {
            // Log successful login
            logger.startup(`Bot logged in as ${client.user.tag}`, {
                botId: client.user.id,
                guilds: client.guilds.cache.size,
                users: client.users.cache.size,
                version: version
            });

            // Set bot presence
            await client.user.setPresence({
                status: config.bot.status,
                activities: [{
                    name: config.bot.activity.name,
                    type: ActivityType[config.bot.activity.type]
                }]
            });

            // Log player status
            if (client.player) {
                logger.info(`Discord Player initialized with ${client.player.extractors.size} extractors`);
            }

            // Log statistics
            logger.info('Bot Statistics', {
                guilds: client.guilds.cache.size,
                users: client.users.cache.size,
                channels: client.channels.cache.size,
                commands: client.commands.size,
                uptime: process.uptime(),
                memoryUsage: process.memoryUsage()
            });

            // Start periodic tasks
            startPeriodicTasks(client);

            logger.startup('Bot is ready and operational!');
            
        } catch (error) {
            logger.error_detailed(error, { context: 'Ready event execution' });
        }
    }
};

function startPeriodicTasks(client) {
    const logger = client.logger;
    
    // Update bot presence every 5 minutes
    setInterval(async () => {
        try {
            const activities = [
                `🎵 Music in ${client.guilds.cache.size} servers`,
                `🎶 Serving ${client.users.cache.size} users`,
                '🎼 YouTube Music Bot',
                `🎧 Playing music 24/7`
            ];

            const randomActivity = activities[Math.floor(Math.random() * activities.length)];
            
            await client.user.setPresence({
                status: 'online',
                activities: [{
                    name: randomActivity,
                    type: ActivityType.Listening
                }]
            });
        } catch (error) {
            logger.warn('Failed to update presence', error.message);
        }
    }, 5 * 60 * 1000); // 5 minutes

    // Clean up inactive voice connections every 10 minutes
    setInterval(async () => {
        try {
            let cleanedUp = 0;
            
            for (const guild of client.guilds.cache.values()) {
                const queue = client.player.nodes.get(guild.id);
                
                if (queue && queue.connection && !queue.isPlaying()) {
                    const voiceChannel = guild.members.me?.voice?.channel;
                    
                    if (voiceChannel) {
                        const members = voiceChannel.members.filter(member => !member.user.bot);
                        
                        // If no non-bot members in voice channel, disconnect
                        if (members.size === 0) {
                            queue.delete();
                            cleanedUp++;
                        }
                    }
                }
            }
            
            if (cleanedUp > 0) {
                logger.info(`Cleaned up ${cleanedUp} inactive voice connections`);
            }
        } catch (error) {
            logger.warn('Error during voice connection cleanup', error.message);
        }
    }, 10 * 60 * 1000); // 10 minutes

    // Log memory usage every hour
    setInterval(() => {
        const memUsage = process.memoryUsage();
        logger.info('Memory Usage', {
            rss: `${Math.round(memUsage.rss / 1024 / 1024)} MB`,
            heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`,
            heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`,
            external: `${Math.round(memUsage.external / 1024 / 1024)} MB`
        });
    }, 60 * 60 * 1000); // 1 hour

    logger.info('Periodic maintenance tasks started');
}

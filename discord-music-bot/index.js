const { 
    Client, 
    GatewayIntentBits, 
    Partials, 
    Collection,
    ActivityType,
    Events
} = require('discord.js');
const { Player } = require('discord-player');
const { YoutubeiExtractor } = require('@discord-player/extractor');
const fs = require('fs');
const path = require('path');

// Load configuration and utilities
const config = require('./config/config.js');
const logger = require('./utils/logger.js');
const database = require('./database/database.js');

// Create Discord client with required intents
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ],
    partials: [
        Partials.Channel,
        Partials.Message,
        Partials.User,
        Partials.GuildMember,
        Partials.Reaction
    ],
    presence: {
        status: config.bot.status,
        activities: [{
            name: config.bot.activity.name,
            type: ActivityType[config.bot.activity.type]
        }]
    }
});

// Initialize collections for commands and cooldowns
client.commands = new Collection();
client.cooldowns = new Collection();
client.playerEvents = new Collection();

// Initialize Discord Player with advanced YouTube extraction
const player = new Player(client, {
    ytdlOptions: {
        filter: 'audioonly',
        highWaterMark: 1 << 25,
        quality: 'highestaudio',
        requestOptions: {
            headers: {
                cookie: process.env.YOUTUBE_COOKIES || ''
            }
        }
    },
    skipFFmpeg: false,
    useLegacyFFmpeg: false,
    smoothVolume: true,
    disableVolume: false,
    leaveOnEmpty: true,
    leaveOnEmptyCooldown: 30000,
    leaveOnEnd: true,
    leaveOnEndCooldown: config.player.autoDisconnectTime,
    bufferingTimeout: 3000,
    connectionTimeout: 30000
});

// Register YouTube extractor for enhanced YouTube support
async function initializePlayer() {
    try {
        await player.extractors.register(YoutubeiExtractor, {
            authentication: process.env.YOUTUBE_COOKIES || undefined
        });
        
        // Load additional extractors
        await player.extractors.loadDefault((ext) => ext !== 'YouTubeExtractor');
        
        logger.startup('Discord Player initialized with YouTube extractor');
    } catch (error) {
        logger.error_detailed(error, { context: 'Player initialization' });
    }
}

// Attach player to client
client.player = player;
client.database = database;

// Load command files
function loadCommands() {
    const commandFolders = fs.readdirSync('./commands').filter(folder => 
        fs.statSync(path.join('./commands', folder)).isDirectory()
    );

    for (const folder of commandFolders) {
        const commandFiles = fs.readdirSync(path.join('./commands', folder))
            .filter(file => file.endsWith('.js'));

        for (const file of commandFiles) {
            try {
                const command = require(path.join(__dirname, 'commands', folder, file));
                
                if ('data' in command && 'execute' in command) {
                    client.commands.set(command.data.name, command);
                    logger.info(`Loaded command: ${command.data.name}`, { 
                        category: folder,
                        file: file 
                    });
                } else {
                    logger.warn(`Command ${file} is missing required properties`, {
                        file: file,
                        folder: folder
                    });
                }
            } catch (error) {
                logger.error_detailed(error, { 
                    context: `Loading command ${file}`,
                    folder: folder
                });
            }
        }
    }

    logger.startup(`Loaded ${client.commands.size} commands`);
}

// Load event files
function loadEvents() {
    const eventFiles = fs.readdirSync('./events').filter(file => file.endsWith('.js'));
    
    for (const file of eventFiles) {
        try {
            const event = require(path.join(__dirname, 'events', file));
            
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args, client));
            } else {
                client.on(event.name, (...args) => event.execute(...args, client));
            }
            
            logger.info(`Loaded event: ${event.name}`, { file: file });
        } catch (error) {
            logger.error_detailed(error, { 
                context: `Loading event ${file}`
            });
        }
    }
}

// Load player events
function loadPlayerEvents() {
    const playerEventFiles = fs.readdirSync('./events/player').filter(file => file.endsWith('.js'));
    
    for (const file of playerEventFiles) {
        try {
            const event = require(path.join(__dirname, 'events', 'player', file));
            
            if (event.once) {
                player.events.once(event.name, (...args) => event.execute(...args, client));
            } else {
                player.events.on(event.name, (...args) => event.execute(...args, client));
            }
            
            logger.info(`Loaded player event: ${event.name}`, { file: file });
        } catch (error) {
            logger.error_detailed(error, { 
                context: `Loading player event ${file}`
            });
        }
    }
}

// Global error handlers
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Promise Rejection:', reason);
    console.log('Promise:', promise);
});

process.on('uncaughtException', (error) => {
    logger.error_detailed(error, { context: 'Uncaught Exception' });
});

process.on('uncaughtExceptionMonitor', (error) => {
    logger.error_detailed(error, { context: 'Uncaught Exception Monitor' });
});

// Graceful shutdown
process.on('SIGINT', async () => {
    logger.shutdown('Received SIGINT, shutting down gracefully...');
    
    try {
        // Stop all music and disconnect from voice channels
        if (client.player) {
            client.guilds.cache.forEach(guild => {
                const queue = client.player.nodes.get(guild.id);
                if (queue) {
                    queue.delete();
                }
            });
        }
        
        // Close database connections
        if (database && database.close) {
            database.close();
        }
        
        // Destroy Discord client
        client.destroy();
        
        logger.shutdown('Bot shut down successfully');
        process.exit(0);
    } catch (error) {
        logger.error_detailed(error, { context: 'Graceful shutdown' });
        process.exit(1);
    }
});

// Rate limiting setup
const { RateLimiterMemory } = require('rate-limiter-flexible');
const rateLimiter = new RateLimiterMemory({
    keyGenerator: (interaction) => interaction.user.id,
    points: config.rateLimit.maxRequests,
    duration: config.rateLimit.window / 1000, // Convert to seconds
});

client.rateLimiter = rateLimiter;

// Initialize bot
async function startBot() {
    try {
        logger.startup('Starting Discord Music Bot...');
        
        // Validate required environment variables
        if (!config.bot.token) {
            throw new Error('BOT_TOKEN is required but not provided');
        }
        
        if (!config.bot.clientId) {
            throw new Error('CLIENT_ID is required but not provided');
        }
        
        // Create necessary directories
        const dirs = ['logs'];
        for (const dir of dirs) {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        }
        
        // Load components
        loadCommands();
        loadEvents();
        
        // Initialize player after client is ready
        await initializePlayer();
        
        // Log in to Discord
        await client.login(config.bot.token);
        
    } catch (error) {
        logger.error_detailed(error, { context: 'Bot startup' });
        process.exit(1);
    }
}

// Enhanced client properties for better functionality
client.config = config;
client.logger = logger;
client.utils = require('./utils/utils.js');

// Command execution helper
client.executeCommand = async (interaction) => {
    const command = client.commands.get(interaction.commandName);
    
    if (!command) {
        logger.warn(`No command matching ${interaction.commandName} was found.`);
        return;
    }

    // Check rate limiting
    try {
        await client.rateLimiter.consume(interaction.user.id);
    } catch (rejRes) {
        const msBeforeNext = rejRes.msBeforeNext || 1000;
        const embed = client.utils.createErrorEmbed(
            'Rate Limited',
            `You are being rate limited. Try again in ${Math.round(msBeforeNext / 1000)} seconds.`
        );
        
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ embeds: [embed] });
        } else {
            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
        return;
    }

    // Check cooldowns
    const { cooldowns } = client;
    if (!cooldowns.has(command.data.name)) {
        cooldowns.set(command.data.name, new Collection());
    }

    const now = Date.now();
    const timestamps = cooldowns.get(command.data.name);
    const defaultCooldownDuration = 3;
    const cooldownAmount = (command.cooldown ?? defaultCooldownDuration) * 1000;

    if (timestamps.has(interaction.user.id)) {
        const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount;

        if (now < expirationTime) {
            const expiredTimestamp = Math.round(expirationTime / 1000);
            const embed = client.utils.createWarningEmbed(
                'Cooldown',
                `Please wait, you are on a cooldown for \`${command.data.name}\`. You can use it again <t:${expiredTimestamp}:R>.`
            );
            
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ embeds: [embed] });
            } else {
                await interaction.reply({ embeds: [embed], ephemeral: true });
            }
            return;
        }
    }

    timestamps.set(interaction.user.id, now);
    setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);

    // Execute command
    try {
        logger.command(command.data.name, interaction.user, interaction.guild);
        await command.execute(interaction, client);
    } catch (error) {
        logger.error_detailed(error, {
            context: `Command execution: ${command.data.name}`,
            user: interaction.user.id,
            guild: interaction.guild?.id
        });

        const errorEmbed = client.utils.createErrorEmbed(
            'Command Error',
            'There was an error while executing this command!'
        );

        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ embeds: [errorEmbed] });
        } else {
            await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }
    }
};

// Start the bot
startBot();

module.exports = client;

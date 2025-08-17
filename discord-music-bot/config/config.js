require('dotenv').config();

module.exports = {
    // Bot Configuration
    bot: {
        token: process.env.BOT_TOKEN,
        clientId: process.env.CLIENT_ID,
        guildId: process.env.GUILD_ID,
        prefix: process.env.PREFIX || '!',
        owners: ['YOUR_USER_ID_HERE'], // Add bot owner IDs
        status: process.env.BOT_STATUS || 'online',
        activity: {
            name: process.env.BOT_ACTIVITY || '🎵 YouTube Music',
            type: process.env.BOT_ACTIVITY_TYPE || 'LISTENING'
        }
    },

    // Database Configuration
    database: {
        type: process.env.DATABASE_TYPE || 'sqlite',
        sqlite: {
            path: process.env.SQLITE_PATH || './database/bot.db'
        },
        mongodb: {
            uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/discord-music-bot',
            database: process.env.MONGODB_DATABASE || 'discord-music-bot'
        }
    },

    // Music Player Configuration
    player: {
        maxQueueSize: parseInt(process.env.MAX_QUEUE_SIZE) || 100,
        defaultVolume: parseInt(process.env.DEFAULT_VOLUME) || 50,
        maxSearchResults: parseInt(process.env.MAX_SEARCH_RESULTS) || 10,
        queuePageSize: parseInt(process.env.QUEUE_PAGE_SIZE) || 10,
        autoDisconnectTime: parseInt(process.env.AUTO_DISCONNECT_TIME) || 300000, // 5 minutes
        ytdlOptions: {
            filter: 'audioonly',
            highWaterMark: 1 << 25,
            quality: 'highestaudio',
            requestOptions: {
                headers: {
                    cookie: process.env.YOUTUBE_COOKIES || ''
                }
            }
        }
    },

    // YouTube Configuration
    youtube: {
        apiKey: process.env.YOUTUBE_API_KEY,
        cookieFile: process.env.COOKIE_FILE || './config/youtube-cookies.txt'
    },

    // DJ Role Configuration
    djRole: {
        enabled: process.env.ENABLE_DJ_ROLE === 'true',
        name: process.env.DJ_ROLE_NAME || 'DJ'
    },

    // Vote Skip Configuration
    voteSkip: {
        enabled: process.env.ENABLE_VOTE_SKIP === 'true',
        threshold: parseFloat(process.env.VOTE_SKIP_THRESHOLD) || 0.5 // 50% of voice channel members
    },

    // Rate Limiting
    rateLimit: {
        window: parseInt(process.env.RATE_LIMIT_WINDOW) || 60000, // 1 minute
        maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 5
    },

    // Logging Configuration
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        file: process.env.LOG_FILE || './logs/bot.log'
    },

    // Web Dashboard (Optional)
    web: {
        enabled: process.env.WEB_ENABLED === 'true',
        port: parseInt(process.env.WEB_PORT) || 3000
    },

    // Development
    development: {
        nodeEnv: process.env.NODE_ENV || 'production',
        debugMode: process.env.DEBUG_MODE === 'true'
    },

    // Embed Colors
    colors: {
        primary: '#FF6B6B',
        success: '#4ECDC4',
        warning: '#FFE66D',
        error: '#FF8E53',
        info: '#4D96FF',
        music: '#9B59B6'
    },

    // Emojis
    emojis: {
        play: '▶️',
        pause: '⏸️',
        stop: '⏹️',
        skip: '⏭️',
        previous: '⏮️',
        shuffle: '🔀',
        repeat: '🔁',
        volume: '🔊',
        mute: '🔇',
        queue: '📜',
        search: '🔍',
        add: '➕',
        remove: '➖',
        heart: '❤️',
        star: '⭐',
        fire: '🔥',
        note: '🎵',
        warning: '⚠️',
        error: '❌',
        success: '✅',
        loading: '⏳'
    },

    // Audio Filters
    filters: {
        bassboost: 'bass=g=20,dynaudnorm=f=200',
        nightcore: 'aresample=48000,asetrate=48000*1.25',
        vaporwave: 'aresample=48000,asetrate=48000*0.8',
        '8d': 'apulsator=hz=0.09',
        karaoke: 'pan=mono|c0=0.5*c0+-0.5*c1|c1=0.5*c1+-0.5*c0',
        vibrato: 'vibrato=f=6.5',
        tremolo: 'tremolo'
    },

    // Command Categories
    categories: {
        MUSIC: 'Music',
        QUEUE: 'Queue',
        FILTERS: 'Filters',
        PLAYLISTS: 'Playlists',
        SETTINGS: 'Settings',
        UTILITY: 'Utility'
    }
};

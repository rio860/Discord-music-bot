const winston = require('winston');
const chalk = require('chalk');
const path = require('path');
const config = require('../config/config.js');

// Custom format for console logging with colors
const consoleFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ level, message, timestamp, stack, ...meta }) => {
        let colorizer = chalk.white;
        
        switch (level) {
            case 'error':
                colorizer = chalk.red;
                break;
            case 'warn':
                colorizer = chalk.yellow;
                break;
            case 'info':
                colorizer = chalk.blue;
                break;
            case 'debug':
                colorizer = chalk.green;
                break;
        }

        let log = `${chalk.gray(timestamp)} ${colorizer(`[${level.toUpperCase()}]`)} ${message}`;
        
        if (stack) {
            log += `\n${chalk.red(stack)}`;
        }
        
        if (Object.keys(meta).length > 0) {
            log += `\n${chalk.gray(JSON.stringify(meta, null, 2))}`;
        }
        
        return log;
    })
);

// File format for file logging
const fileFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

// Create logger instance
const logger = winston.createLogger({
    level: config.logging.level,
    format: winston.format.errors({ stack: true }),
    defaultMeta: { service: 'discord-music-bot' },
    transports: [
        // Console transport
        new winston.transports.Console({
            format: consoleFormat
        }),
        
        // File transport for errors
        new winston.transports.File({
            filename: path.join(__dirname, '..', 'logs', 'error.log'),
            level: 'error',
            format: fileFormat,
            maxsize: 5242880, // 5MB
            maxFiles: 5
        }),
        
        // File transport for all logs
        new winston.transports.File({
            filename: path.join(__dirname, '..', 'logs', 'combined.log'),
            format: fileFormat,
            maxsize: 5242880, // 5MB
            maxFiles: 10
        })
    ],
    
    // Handle uncaught exceptions
    exceptionHandlers: [
        new winston.transports.File({
            filename: path.join(__dirname, '..', 'logs', 'exceptions.log')
        })
    ],
    
    // Handle unhandled promise rejections
    rejectionHandlers: [
        new winston.transports.File({
            filename: path.join(__dirname, '..', 'logs', 'rejections.log')
        })
    ]
});

// Add custom methods for specific use cases
logger.command = (commandName, user, guild, options = {}) => {
    logger.info(`Command executed: ${commandName}`, {
        command: commandName,
        user: {
            id: user?.id,
            username: user?.username,
            discriminator: user?.discriminator
        },
        guild: {
            id: guild?.id,
            name: guild?.name
        },
        ...options
    });
};

logger.music = (action, track, user, guild) => {
    logger.info(`Music action: ${action}`, {
        action,
        track: {
            title: track?.title,
            author: track?.author,
            duration: track?.duration,
            url: track?.url
        },
        user: {
            id: user?.id,
            username: user?.username
        },
        guild: {
            id: guild?.id,
            name: guild?.name
        }
    });
};

logger.error_detailed = (error, context = {}) => {
    logger.error(error.message, {
        error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
            code: error.code
        },
        ...context
    });
};

logger.startup = (message, details = {}) => {
    logger.info(chalk.cyan(`🚀 ${message}`), details);
};

logger.shutdown = (message, details = {}) => {
    logger.info(chalk.yellow(`🛑 ${message}`), details);
};

module.exports = logger;

const { EmbedBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const config = require('../config/config.js');
const humanizeDuration = require('humanize-duration');
const prettyBytes = require('pretty-bytes');

/**
 * Utility functions for the Discord music bot
 */
class Utils {
    /**
     * Create a standardized embed
     * @param {Object} options - Embed options
     * @returns {EmbedBuilder}
     */
    static createEmbed(options = {}) {
        const embed = new EmbedBuilder()
            .setColor(config.colors[options.color] || config.colors.primary)
            .setTimestamp();

        if (options.title) embed.setTitle(options.title);
        if (options.description) embed.setDescription(options.description);
        if (options.author) embed.setAuthor(options.author);
        if (options.footer) embed.setFooter(options.footer);
        if (options.thumbnail) embed.setThumbnail(options.thumbnail);
        if (options.image) embed.setImage(options.image);
        if (options.url) embed.setURL(options.url);
        if (options.fields) embed.addFields(options.fields);

        return embed;
    }

    /**
     * Create a success embed
     * @param {string} title - Embed title
     * @param {string} description - Embed description
     * @returns {EmbedBuilder}
     */
    static createSuccessEmbed(title, description) {
        return this.createEmbed({
            color: 'success',
            title: `${config.emojis.success} ${title}`,
            description
        });
    }

    /**
     * Create an error embed
     * @param {string} title - Embed title
     * @param {string} description - Embed description
     * @returns {EmbedBuilder}
     */
    static createErrorEmbed(title, description) {
        return this.createEmbed({
            color: 'error',
            title: `${config.emojis.error} ${title}`,
            description
        });
    }

    /**
     * Create a warning embed
     * @param {string} title - Embed title
     * @param {string} description - Embed description
     * @returns {EmbedBuilder}
     */
    static createWarningEmbed(title, description) {
        return this.createEmbed({
            color: 'warning',
            title: `${config.emojis.warning} ${title}`,
            description
        });
    }

    /**
     * Create music embed for currently playing track
     * @param {Object} track - Track object
     * @param {Object} queue - Queue object
     * @returns {EmbedBuilder}
     */
    static createMusicEmbed(track, queue = null) {
        const embed = this.createEmbed({
            color: 'music',
            title: `${config.emojis.note} Now Playing`,
            description: `**[${track.title}](${track.url})**`,
            thumbnail: track.thumbnail,
            fields: [
                {
                    name: 'Artist',
                    value: track.author || 'Unknown',
                    inline: true
                },
                {
                    name: 'Duration',
                    value: this.formatDuration(track.durationMS),
                    inline: true
                },
                {
                    name: 'Requested by',
                    value: `<@${track.requestedBy?.id}>` || 'Unknown',
                    inline: true
                }
            ]
        });

        if (queue) {
            embed.addFields(
                {
                    name: 'Queue',
                    value: `${queue.tracks.data.length} track(s)`,
                    inline: true
                },
                {
                    name: 'Volume',
                    value: `${queue.node.volume}%`,
                    inline: true
                },
                {
                    name: 'Loop',
                    value: queue.repeatMode === 0 ? 'Off' : queue.repeatMode === 1 ? 'Track' : 'Queue',
                    inline: true
                }
            );
        }

        return embed;
    }

    /**
     * Create queue embed
     * @param {Object} queue - Queue object
     * @param {number} page - Current page
     * @returns {EmbedBuilder}
     */
    static createQueueEmbed(queue, page = 1) {
        const pageSize = config.player.queuePageSize;
        const tracks = queue.tracks.data;
        const totalPages = Math.ceil(tracks.length / pageSize);
        const start = (page - 1) * pageSize;
        const end = start + pageSize;

        let description = '';
        
        if (queue.currentTrack) {
            description += `**Currently Playing:**\n\`1.\` [${queue.currentTrack.title}](${queue.currentTrack.url}) - \`${this.formatDuration(queue.currentTrack.durationMS)}\`\n\n`;
        }

        if (tracks.length === 0) {
            description += 'Queue is empty.';
        } else {
            description += '**Up Next:**\n';
            const pageTracks = tracks.slice(start, end);
            
            pageTracks.forEach((track, index) => {
                const trackNumber = start + index + 2; // +2 because currentTrack is #1
                description += `\`${trackNumber}.\` [${track.title}](${track.url}) - \`${this.formatDuration(track.durationMS)}\` | <@${track.requestedBy?.id}>\n`;
            });
        }

        const embed = this.createEmbed({
            color: 'info',
            title: `${config.emojis.queue} Queue`,
            description,
            footer: {
                text: `Page ${page}/${totalPages} • ${tracks.length} track(s) in queue • Total duration: ${this.formatDuration(this.calculateQueueDuration(queue))}`
            }
        });

        return embed;
    }

    /**
     * Create search results embed with select menu
     * @param {Array} results - Search results
     * @param {string} query - Search query
     * @returns {Object} - Embed and components
     */
    static createSearchEmbed(results, query) {
        const embed = this.createEmbed({
            color: 'info',
            title: `${config.emojis.search} Search Results`,
            description: `Search results for: **${query}**\n\nSelect a track to play:`,
            footer: {
                text: 'This menu will expire in 30 seconds'
            }
        });

        const options = results.slice(0, 10).map((track, index) => ({
            label: track.title.length > 100 ? track.title.substring(0, 97) + '...' : track.title,
            description: `${track.author} • ${this.formatDuration(track.durationMS)}`.substring(0, 100),
            value: `search_result_${index}`,
            emoji: config.emojis.note
        }));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('search_select')
            .setPlaceholder('Choose a track to play')
            .addOptions(options);

        const row = new ActionRowBuilder().addComponents(selectMenu);

        return { embed, components: [row] };
    }

    /**
     * Create music control buttons
     * @param {Object} queue - Queue object
     * @returns {ActionRowBuilder}
     */
    static createMusicControls(queue) {
        const row = new ActionRowBuilder();

        // Previous button
        row.addComponents(
            new ButtonBuilder()
                .setCustomId('music_previous')
                .setEmoji(config.emojis.previous)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(!queue?.history?.previousTrack)
        );

        // Play/Pause button
        row.addComponents(
            new ButtonBuilder()
                .setCustomId('music_playpause')
                .setEmoji(queue?.node?.isPaused() ? config.emojis.play : config.emojis.pause)
                .setStyle(ButtonStyle.Primary)
        );

        // Stop button
        row.addComponents(
            new ButtonBuilder()
                .setCustomId('music_stop')
                .setEmoji(config.emojis.stop)
                .setStyle(ButtonStyle.Danger)
        );

        // Skip button
        row.addComponents(
            new ButtonBuilder()
                .setCustomId('music_skip')
                .setEmoji(config.emojis.skip)
                .setStyle(ButtonStyle.Secondary)
        );

        // Shuffle button
        row.addComponents(
            new ButtonBuilder()
                .setCustomId('music_shuffle')
                .setEmoji(config.emojis.shuffle)
                .setStyle(ButtonStyle.Secondary)
        );

        return row;
    }

    /**
     * Create volume control buttons
     * @param {number} volume - Current volume
     * @returns {ActionRowBuilder}
     */
    static createVolumeControls(volume = 50) {
        const row = new ActionRowBuilder();

        row.addComponents(
            new ButtonBuilder()
                .setCustomId('volume_down')
                .setLabel('-10%')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(volume <= 0),
            
            new ButtonBuilder()
                .setCustomId('volume_mute')
                .setEmoji(volume === 0 ? config.emojis.mute : config.emojis.volume)
                .setStyle(ButtonStyle.Secondary),
            
            new ButtonBuilder()
                .setCustomId('volume_up')
                .setLabel('+10%')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(volume >= 100)
        );

        return row;
    }

    /**
     * Format duration from milliseconds to human readable format
     * @param {number} ms - Duration in milliseconds
     * @returns {string}
     */
    static formatDuration(ms) {
        if (!ms || ms === 0) return '00:00';
        
        return humanizeDuration(ms, {
            maxDecimalPoints: 0,
            delimiter: ', ',
            spacer: '',
            language: 'shortEn',
            languages: {
                shortEn: {
                    h: () => 'h',
                    m: () => 'm',
                    s: () => 's',
                    ms: () => 'ms',
                }
            }
        });
    }

    /**
     * Format duration in MM:SS or HH:MM:SS format
     * @param {number} ms - Duration in milliseconds
     * @returns {string}
     */
    static formatTime(ms) {
        if (!ms || ms === 0) return '00:00';
        
        const seconds = Math.floor((ms / 1000) % 60);
        const minutes = Math.floor((ms / 1000 / 60) % 60);
        const hours = Math.floor(ms / 1000 / 60 / 60);

        if (hours > 0) {
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    /**
     * Calculate total queue duration
     * @param {Object} queue - Queue object
     * @returns {number}
     */
    static calculateQueueDuration(queue) {
        let total = 0;
        
        if (queue.currentTrack) {
            total += queue.currentTrack.durationMS || 0;
        }
        
        queue.tracks.data.forEach(track => {
            total += track.durationMS || 0;
        });
        
        return total;
    }

    /**
     * Create progress bar for current track
     * @param {Object} queue - Queue object
     * @returns {string}
     */
    static createProgressBar(queue) {
        if (!queue?.node?.streamTime || !queue?.currentTrack?.durationMS) {
            return '`[──────────]` 00:00 / 00:00';
        }

        const current = queue.node.streamTime;
        const total = queue.currentTrack.durationMS;
        const progress = Math.round((current / total) * 10);

        let bar = '';
        for (let i = 0; i < 10; i++) {
            if (i === progress) {
                bar += '🔘';
            } else {
                bar += '▬';
            }
        }

        return `\`[${bar}]\` ${this.formatTime(current)} / ${this.formatTime(total)}`;
    }

    /**
     * Validate YouTube URL
     * @param {string} url - URL to validate
     * @returns {boolean}
     */
    static isValidYouTubeURL(url) {
        const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
        return youtubeRegex.test(url);
    }

    /**
     * Validate playlist URL
     * @param {string} url - URL to validate
     * @returns {boolean}
     */
    static isYouTubePlaylist(url) {
        return url.includes('playlist?list=') || url.includes('&list=');
    }

    /**
     * Clean track title
     * @param {string} title - Track title
     * @returns {string}
     */
    static cleanTitle(title) {
        return title
            .replace(/[\[\(].*?[\]\)]/g, '') // Remove content in brackets/parentheses
            .replace(/official\s+(video|audio|music)/gi, '') // Remove "official video/audio"
            .replace(/\s+/g, ' ') // Replace multiple spaces with single space
            .trim();
    }

    /**
     * Truncate text to specified length
     * @param {string} text - Text to truncate
     * @param {number} length - Maximum length
     * @returns {string}
     */
    static truncate(text, length = 100) {
        if (!text) return '';
        return text.length > length ? text.substring(0, length - 3) + '...' : text;
    }

    /**
     * Check if user has DJ permissions
     * @param {Object} member - Guild member
     * @param {Object} guildSettings - Guild settings
     * @returns {boolean}
     */
    static hasDJPermissions(member, guildSettings = null) {
        // Bot owners always have DJ permissions
        if (config.bot.owners.includes(member.id)) return true;
        
        // Users with admin permissions have DJ permissions
        if (member.permissions.has('Administrator')) return true;
        
        // Check DJ role if enabled
        if (config.djRole.enabled && guildSettings?.djRoleId) {
            return member.roles.cache.has(guildSettings.djRoleId);
        }
        
        // Default DJ role check
        if (config.djRole.enabled) {
            const djRole = member.guild.roles.cache.find(role => 
                role.name.toLowerCase() === config.djRole.name.toLowerCase()
            );
            if (djRole && member.roles.cache.has(djRole.id)) return true;
        }
        
        // If DJ role is disabled, everyone has DJ permissions
        return !config.djRole.enabled;
    }

    /**
     * Get random element from array
     * @param {Array} array - Array to get random element from
     * @returns {*}
     */
    static getRandomElement(array) {
        return array[Math.floor(Math.random() * array.length)];
    }

    /**
     * Shuffle array
     * @param {Array} array - Array to shuffle
     * @returns {Array}
     */
    static shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    /**
     * Format file size
     * @param {number} bytes - File size in bytes
     * @returns {string}
     */
    static formatBytes(bytes) {
        return prettyBytes(bytes);
    }

    /**
     * Capitalize first letter of string
     * @param {string} str - String to capitalize
     * @returns {string}
     */
    static capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    /**
     * Wait for specified milliseconds
     * @param {number} ms - Milliseconds to wait
     * @returns {Promise}
     */
    static wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = Utils;

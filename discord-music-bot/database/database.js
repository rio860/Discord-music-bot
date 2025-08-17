const config = require('../config/config.js');
const logger = require('../utils/logger.js');
const path = require('path');

let db;

// SQLite Database Implementation
class SQLiteDatabase {
    constructor() {
        const Database = require('better-sqlite3');
        const dbPath = path.resolve(config.database.sqlite.path);
        
        // Ensure database directory exists
        const fs = require('fs');
        const dir = path.dirname(dbPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        
        this.db = new Database(dbPath);
        this.init();
    }

    init() {
        // Create tables
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT,
                discriminator TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS user_favorites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                author TEXT,
                url TEXT NOT NULL,
                duration INTEGER,
                thumbnail TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS guild_settings (
                guild_id TEXT PRIMARY KEY,
                dj_role_id TEXT,
                music_channel_id TEXT,
                default_volume INTEGER DEFAULT 50,
                max_queue_size INTEGER DEFAULT 100,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS search_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                guild_id TEXT,
                query TEXT NOT NULL,
                result_count INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS user_playlists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                description TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS playlist_tracks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                playlist_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                author TEXT,
                url TEXT NOT NULL,
                duration INTEGER,
                thumbnail TEXT,
                position INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (playlist_id) REFERENCES user_playlists (id) ON DELETE CASCADE
            )
        `);

        logger.info('SQLite database initialized');
    }

    // User methods
    async createUser(userId, username, discriminator) {
        const stmt = this.db.prepare(`
            INSERT OR REPLACE INTO users (id, username, discriminator, updated_at) 
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `);
        return stmt.run(userId, username, discriminator);
    }

    async getUser(userId) {
        const stmt = this.db.prepare('SELECT * FROM users WHERE id = ?');
        return stmt.get(userId);
    }

    // Favorites methods
    async addFavorite(userId, track) {
        const stmt = this.db.prepare(`
            INSERT INTO user_favorites (user_id, title, author, url, duration, thumbnail) 
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        return stmt.run(userId, track.title, track.author, track.url, track.duration, track.thumbnail);
    }

    async removeFavorite(userId, url) {
        const stmt = this.db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND url = ?');
        return stmt.run(userId, url);
    }

    async getFavorites(userId, limit = 50) {
        const stmt = this.db.prepare(`
            SELECT * FROM user_favorites 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT ?
        `);
        return stmt.all(userId, limit);
    }

    async isFavorite(userId, url) {
        const stmt = this.db.prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND url = ?');
        return !!stmt.get(userId, url);
    }

    // Search history methods
    async addSearchHistory(userId, guildId, query, resultCount) {
        const stmt = this.db.prepare(`
            INSERT INTO search_history (user_id, guild_id, query, result_count) 
            VALUES (?, ?, ?, ?)
        `);
        return stmt.run(userId, guildId, query, resultCount);
    }

    async getSearchHistory(userId, limit = 10) {
        const stmt = this.db.prepare(`
            SELECT * FROM search_history 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT ?
        `);
        return stmt.all(userId, limit);
    }

    // Guild settings methods
    async getGuildSettings(guildId) {
        const stmt = this.db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?');
        return stmt.get(guildId);
    }

    async updateGuildSettings(guildId, settings) {
        const stmt = this.db.prepare(`
            INSERT OR REPLACE INTO guild_settings 
            (guild_id, dj_role_id, music_channel_id, default_volume, max_queue_size, updated_at) 
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `);
        return stmt.run(
            guildId, 
            settings.djRoleId, 
            settings.musicChannelId, 
            settings.defaultVolume, 
            settings.maxQueueSize
        );
    }

    // Playlist methods
    async createPlaylist(userId, name, description) {
        const stmt = this.db.prepare(`
            INSERT INTO user_playlists (user_id, name, description) 
            VALUES (?, ?, ?)
        `);
        return stmt.run(userId, name, description);
    }

    async getUserPlaylists(userId) {
        const stmt = this.db.prepare('SELECT * FROM user_playlists WHERE user_id = ? ORDER BY created_at DESC');
        return stmt.all(userId);
    }

    async deletePlaylist(playlistId, userId) {
        const stmt = this.db.prepare('DELETE FROM user_playlists WHERE id = ? AND user_id = ?');
        return stmt.run(playlistId, userId);
    }

    async addTrackToPlaylist(playlistId, track) {
        const stmt = this.db.prepare(`
            INSERT INTO playlist_tracks (playlist_id, title, author, url, duration, thumbnail, position) 
            VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM playlist_tracks WHERE playlist_id = ?))
        `);
        return stmt.run(playlistId, track.title, track.author, track.url, track.duration, track.thumbnail, playlistId);
    }

    async getPlaylistTracks(playlistId) {
        const stmt = this.db.prepare('SELECT * FROM playlist_tracks WHERE playlist_id = ? ORDER BY position');
        return stmt.all(playlistId);
    }

    close() {
        if (this.db) {
            this.db.close();
        }
    }
}

// MongoDB Database Implementation
class MongoDatabase {
    constructor() {
        this.mongoose = require('mongoose');
        this.init();
    }

    async init() {
        try {
            await this.mongoose.connect(config.database.mongodb.uri, {
                useNewUrlParser: true,
                useUnifiedTopology: true,
                dbName: config.database.mongodb.database
            });

            // Define schemas
            this.UserSchema = new this.mongoose.Schema({
                _id: String,
                username: String,
                discriminator: String,
                createdAt: { type: Date, default: Date.now },
                updatedAt: { type: Date, default: Date.now }
            });

            this.FavoriteSchema = new this.mongoose.Schema({
                userId: { type: String, required: true },
                title: { type: String, required: true },
                author: String,
                url: { type: String, required: true },
                duration: Number,
                thumbnail: String,
                createdAt: { type: Date, default: Date.now }
            });

            this.GuildSettingsSchema = new this.mongoose.Schema({
                _id: String,
                djRoleId: String,
                musicChannelId: String,
                defaultVolume: { type: Number, default: 50 },
                maxQueueSize: { type: Number, default: 100 },
                createdAt: { type: Date, default: Date.now },
                updatedAt: { type: Date, default: Date.now }
            });

            this.SearchHistorySchema = new this.mongoose.Schema({
                userId: { type: String, required: true },
                guildId: String,
                query: { type: String, required: true },
                resultCount: { type: Number, default: 0 },
                createdAt: { type: Date, default: Date.now }
            });

            this.PlaylistSchema = new this.mongoose.Schema({
                userId: { type: String, required: true },
                name: { type: String, required: true },
                description: String,
                tracks: [{
                    title: String,
                    author: String,
                    url: String,
                    duration: Number,
                    thumbnail: String,
                    position: Number
                }],
                createdAt: { type: Date, default: Date.now },
                updatedAt: { type: Date, default: Date.now }
            });

            // Create models
            this.User = this.mongoose.model('User', this.UserSchema);
            this.Favorite = this.mongoose.model('Favorite', this.FavoriteSchema);
            this.GuildSettings = this.mongoose.model('GuildSettings', this.GuildSettingsSchema);
            this.SearchHistory = this.mongoose.model('SearchHistory', this.SearchHistorySchema);
            this.Playlist = this.mongoose.model('Playlist', this.PlaylistSchema);

            logger.info('MongoDB database initialized');
        } catch (error) {
            logger.error_detailed(error, { context: 'MongoDB initialization' });
            throw error;
        }
    }

    // Implementation methods would be similar to SQLite but using Mongoose
    // For brevity, I'll implement key methods
    async createUser(userId, username, discriminator) {
        return await this.User.findByIdAndUpdate(
            userId,
            { username, discriminator, updatedAt: new Date() },
            { upsert: true, new: true }
        );
    }

    async addFavorite(userId, track) {
        const favorite = new this.Favorite({ userId, ...track });
        return await favorite.save();
    }

    async getFavorites(userId, limit = 50) {
        return await this.Favorite.find({ userId }).limit(limit).sort({ createdAt: -1 });
    }

    // Add other methods as needed...

    async close() {
        await this.mongoose.connection.close();
    }
}

// Database factory
function createDatabase() {
    if (config.database.type === 'mongodb') {
        return new MongoDatabase();
    } else {
        return new SQLiteDatabase();
    }
}

// Initialize database
try {
    db = createDatabase();
    logger.info(`Database initialized: ${config.database.type}`);
} catch (error) {
    logger.error_detailed(error, { context: 'Database initialization' });
    process.exit(1);
}

module.exports = db;

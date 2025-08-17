# 🎵 Advanced Discord Music Bot

A feature-rich Discord music bot focused on YouTube with advanced functionality, interactive controls, and high-quality audio streaming.

## ✨ Features

### 🎵 Core YouTube Features
- **YouTube Search** with interactive selection menu
- **YouTube Playlists** support (import entire playlists)
- **YouTube Live Streaming** support
- **High-quality audio** extraction (opus/webm)
- **YouTube Music** integration
- **Trending music** recommendations

### 🎛️ Advanced Bot Features
- **Slash Commands** with autocomplete
- **Interactive Buttons** and select menus
- **Advanced Queue System** (shuffle, loop, repeat, skip voting)
- **Volume Control** and audio filters
- **Rich Embeds** with thumbnails and progress bars
- **User Favorites System** with database storage
- **Search History** and recommendations
- **Multi-server Support** with separate queues
- **DJ Role Permissions** and vote skip
- **Auto-disconnect** and cleanup
- **Real-time Now Playing** updates

### 🔧 Technical Features
- **Node.js** with Discord.js v14+
- **Modern YouTube** extraction
- **SQLite/MongoDB** database support
- **Comprehensive Error Handling**
- **Environment Variables** for security
- **Memory Optimization**
- **Rate Limiting**
- **Logging System**

## 📋 Prerequisites

- **Node.js** 18.0.0 or higher
- **npm** 8.0.0 or higher
- **FFmpeg** (for audio processing)
- **Discord Bot Token**
- **Discord Application** with bot permissions

## 🚀 Installation

### 1. Clone or Download

```bash
# If using Git
git clone https://github.com/yourusername/discord-music-bot.git
cd discord-music-bot

# Or download and extract the ZIP file
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Install FFmpeg

#### Windows:
1. Download FFmpeg from [https://ffmpeg.org/download.html](https://ffmpeg.org/download.html)
2. Extract to `C:\ffmpeg`
3. Add `C:\ffmpeg\bin` to your system PATH

#### macOS:
```bash
# Using Homebrew
brew install ffmpeg
```

#### Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install ffmpeg
```

### 4. Create Discord Application

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click "New Application"
3. Give it a name and create
4. Go to "Bot" section
5. Click "Add Bot"
6. Copy the bot token (keep it secret!)
7. Enable necessary intents:
   - Message Content Intent
   - Server Members Intent (optional, for better functionality)

### 5. Get Bot Permissions

Copy this link and replace `YOUR_CLIENT_ID` with your Application's Client ID:

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=3147840&scope=bot%20applications.commands
```

Required Permissions:
- Send Messages
- Use Slash Commands
- Connect to Voice
- Speak in Voice
- Use Voice Activity
- Embed Links
- Attach Files
- Read Message History
- Add Reactions
- Use External Emojis

## ⚙️ Configuration

### 1. Environment Setup

Copy `.env.example` to `.env`:

```bash
# Windows
copy .env.example .env

# macOS/Linux
cp .env.example .env
```

### 2. Edit Environment Variables

Open `.env` and configure:

```env
# Required
BOT_TOKEN=your_discord_bot_token_here
CLIENT_ID=your_discord_application_client_id_here

# Optional
GUILD_ID=your_test_guild_id_here_optional
YOUTUBE_API_KEY=your_youtube_api_key_optional

# Database (SQLite is default)
DATABASE_TYPE=sqlite
SQLITE_PATH=./database/bot.db

# Bot Settings
DEFAULT_VOLUME=50
MAX_QUEUE_SIZE=100
AUTO_DISCONNECT_TIME=300000

# DJ Role & Vote Skip
ENABLE_DJ_ROLE=true
DJ_ROLE_NAME=DJ
ENABLE_VOTE_SKIP=true
VOTE_SKIP_THRESHOLD=0.5
```

### 3. Configure Bot Owners

Edit `config/config.js` and add your Discord User ID to the `owners` array:

```javascript
owners: ['YOUR_DISCORD_USER_ID_HERE']
```

## 🎵 Usage

### 1. Start the Bot

```bash
# Production
npm start

# Development (with auto-restart)
npm run dev
```

### 2. Deploy Slash Commands (First Time Only)

```bash
npm run deploy-commands
```

### 3. Basic Commands

- `/play <song>` - Play a song or add to queue
- `/play <song> search:true` - Show search results to choose from
- `/queue` - Show the current queue
- `/skip` - Skip current track (or vote skip)
- `/volume <0-100>` - Set volume
- `/stop` - Stop music and clear queue
- `/pause` - Pause/resume music
- `/nowplaying` - Show current track info
- `/shuffle` - Shuffle the queue
- `/loop` - Toggle loop mode (off/track/queue)

### 4. Advanced Features

#### Search with Selection:
```
/play query:shape of you search:true
```

#### YouTube Playlist:
```
/play query:https://www.youtube.com/playlist?list=PLAYLIST_ID
```

#### Skip Multiple:
```
/skip amount:3
```

#### Immediate Play (skip current):
```
/play query:new song skip:true
```

## 📁 Project Structure

```
discord-music-bot/
├── commands/
│   ├── music/          # Music-related commands
│   ├── queue/          # Queue management commands
│   ├── filters/        # Audio filter commands
│   ├── playlists/      # Playlist commands
│   └── utility/        # Utility commands
├── events/
│   ├── player/         # Discord Player events
│   ├── ready.js        # Bot ready event
│   └── interactionCreate.js
├── utils/
│   ├── logger.js       # Winston logging system
│   ├── utils.js        # Utility functions
│   └── deploy-commands.js
├── database/
│   └── database.js     # Database operations
├── config/
│   └── config.js       # Configuration settings
├── logs/              # Log files
├── .env.example       # Environment template
├── package.json       # Dependencies
└── index.js          # Main bot file
```

## 🎛️ Interactive Controls

The bot features interactive button controls that appear with music:

### Music Controls:
- ⏮️ Previous Track
- ⏸️/▶️ Play/Pause
- ⏹️ Stop
- ⏭️ Skip
- 🔀 Shuffle

### Volume Controls:
- 🔉 Volume Down (-10%)
- 🔇/🔊 Mute/Unmute
- 🔊 Volume Up (+10%)

### Queue Controls:
- ⬅️➡️ Navigate pages
- 🗑️ Clear Queue
- 🔀 Shuffle Queue
- 🔁 Loop Toggle

## 🎚️ Audio Filters

Available audio filters (if implemented):
- Bass Boost
- Nightcore
- Vaporwave
- 8D Audio
- Karaoke
- Vibrato
- Tremolo

## 📊 Database Features

### User Features:
- **Favorites System** - Save your favorite tracks
- **Search History** - Autocomplete based on your searches
- **Personal Playlists** - Create and manage custom playlists

### Guild Features:
- **DJ Role Configuration** - Set custom DJ roles
- **Volume Preferences** - Remember server volume settings
- **Music Channel** - Designate music-only channels

## 🔧 Customization

### 1. Add New Commands

Create a new file in the appropriate `commands/` folder:

```javascript
const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yourcommand')
        .setDescription('Your command description'),
    
    category: 'Music',
    cooldown: 3,
    
    async execute(interaction, client) {
        // Command logic here
    }
};
```

### 2. Modify Configuration

Edit `config/config.js` to change:
- Colors and emojis
- Default settings
- Audio filters
- Rate limits

### 3. Add Event Handlers

Create new event files in `events/` or `events/player/`:

```javascript
module.exports = {
    name: 'eventName',
    once: false, // Set to true for one-time events
    async execute(...args, client) {
        // Event logic here
    }
};
```

## 🐛 Troubleshooting

### Common Issues:

#### Bot doesn't respond to commands:
- Check if slash commands are deployed: `npm run deploy-commands`
- Verify bot has proper permissions in your server
- Check bot token is correct in `.env`

#### Audio not working:
- Install FFmpeg and ensure it's in PATH
- Check bot has "Connect" and "Speak" permissions
- Verify voice channel permissions

#### Database errors:
- Ensure database directory exists
- Check SQLite file permissions
- For MongoDB, verify connection string

#### Rate limiting issues:
- Check your internet connection
- Verify YouTube is accessible
- Consider using YouTube API key for better rates

### Debug Mode:

Enable debug mode in `.env`:
```env
DEBUG_MODE=true
LOG_LEVEL=debug
```

### Log Files:

Check log files in `logs/` directory:
- `combined.log` - All logs
- `error.log` - Error logs only
- `exceptions.log` - Uncaught exceptions

## 📄 Environment Variables Reference

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `BOT_TOKEN` | String | Required | Discord bot token |
| `CLIENT_ID` | String | Required | Discord application client ID |
| `GUILD_ID` | String | Optional | Test guild ID for faster command deployment |
| `DATABASE_TYPE` | String | `sqlite` | Database type (sqlite/mongodb) |
| `SQLITE_PATH` | String | `./database/bot.db` | SQLite database file path |
| `DEFAULT_VOLUME` | Number | `50` | Default volume (0-100) |
| `MAX_QUEUE_SIZE` | Number | `100` | Maximum tracks in queue |
| `ENABLE_DJ_ROLE` | Boolean | `true` | Enable DJ role restrictions |
| `DJ_ROLE_NAME` | String | `DJ` | Name of DJ role |
| `ENABLE_VOTE_SKIP` | Boolean | `true` | Enable vote skip feature |
| `VOTE_SKIP_THRESHOLD` | Number | `0.5` | Percentage needed to skip (0.0-1.0) |
| `AUTO_DISCONNECT_TIME` | Number | `300000` | Auto-disconnect time in ms |
| `RATE_LIMIT_WINDOW` | Number | `60000` | Rate limit window in ms |
| `RATE_LIMIT_MAX_REQUESTS` | Number | `5` | Max requests per window |
| `LOG_LEVEL` | String | `info` | Logging level (error/warn/info/debug) |
| `NODE_ENV` | String | `production` | Environment mode |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Create Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## ❤️ Support

If you found this helpful, please consider:
- ⭐ Starring the repository
- 🐛 Reporting bugs
- 💡 Suggesting features
- 📖 Improving documentation

## 📞 Contact

- Discord: YourUsername#1234
- GitHub Issues: [Create an issue](https://github.com/yourusername/discord-music-bot/issues)

---

**Note:** This bot is for educational purposes. Make sure to comply with YouTube's Terms of Service and Discord's Terms of Service when using this bot.

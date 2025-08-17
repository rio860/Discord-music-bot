const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config/config.js');

const commands = [];

// Grab all the command folders from the commands directory
const foldersPath = path.join(__dirname, '..', 'commands');
const commandFolders = fs.readdirSync(foldersPath).filter(folder => 
    fs.statSync(path.join(foldersPath, folder)).isDirectory()
);

// Grab all the command files from each folder
for (const folder of commandFolders) {
    const commandsPath = path.join(foldersPath, folder);
    const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
    
    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);
        
        if ('data' in command && 'execute' in command) {
            commands.push(command.data.toJSON());
            console.log(`✓ Loaded command: ${command.data.name} (${folder})`);
        } else {
            console.log(`⚠️  [WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
        }
    }
}

// Construct and prepare an instance of the REST module
const rest = new REST().setToken(config.bot.token);

// Deploy commands
(async () => {
    try {
        console.log(`🚀 Started refreshing ${commands.length} application (/) commands.`);

        let data;
        
        if (config.bot.guildId) {
            // Deploy to specific guild (faster for testing)
            console.log(`📡 Deploying commands to guild: ${config.bot.guildId}`);
            data = await rest.put(
                Routes.applicationGuildCommands(config.bot.clientId, config.bot.guildId),
                { body: commands },
            );
        } else {
            // Deploy globally (takes up to 1 hour)
            console.log('🌍 Deploying commands globally (may take up to 1 hour to update)...');
            data = await rest.put(
                Routes.applicationCommands(config.bot.clientId),
                { body: commands },
            );
        }

        console.log(`✅ Successfully reloaded ${data.length} application (/) commands.`);
        
        // List deployed commands
        console.log('\n📋 Deployed commands:');
        data.forEach((command, index) => {
            console.log(`${index + 1}. /${command.name} - ${command.description}`);
        });

        console.log('\n🎉 Command deployment completed successfully!');
        console.log('\n💡 Tips:');
        console.log('   • Guild commands update instantly');
        console.log('   • Global commands can take up to 1 hour to update');
        console.log('   • You only need to run this when you add/modify commands');

        process.exit(0);
        
    } catch (error) {
        console.error('❌ Error deploying commands:', error);
        
        if (error.code === 50001) {
            console.error('\n🔒 Missing Access: Bot is not in the specified guild or lacks permissions');
        } else if (error.code === 50035) {
            console.error('\n📝 Invalid Form Body: Check your command data structure');
        } else if (error.rawError?.code === 50001) {
            console.error('\n🤖 Bot Token Error: Invalid bot token or missing permissions');
        }
        
        console.log('\n🛠️  Troubleshooting:');
        console.log('   1. Verify BOT_TOKEN in .env file');
        console.log('   2. Verify CLIENT_ID in .env file');
        console.log('   3. Ensure bot is in the target guild (if using GUILD_ID)');
        console.log('   4. Check bot has application.commands permission');
        
        process.exit(1);
    }
})();

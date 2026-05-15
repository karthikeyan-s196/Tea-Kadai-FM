require('dotenv').config();

const { Client, GatewayIntentBits } = require('discord.js');
const {
    joinVoiceChannel,
    createAudioPlayer,
    createAudioResource,
    AudioPlayerStatus
} = require('@discordjs/voice');

const play = require('play-dl');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ENV VARIABLES
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const PREFIX = process.env.PREFIX;

const commands = JSON.parse(fs.readFileSync('./commands.json'));

let queue = [];
let player = createAudioPlayer();
let connection;

client.on('ready', () => {
    console.log(`✅ Logged in as ${client.user.tag}`);
    console.log(`📌 Client ID: ${CLIENT_ID}`);
    console.log(`🏠 Guild ID: ${GUILD_ID}`);
});

client.on('messageCreate', async (message) => {
    if (!message.content.startsWith(PREFIX) || message.author.bot) return;

    const args = message.content.slice(PREFIX.length).split(" ");
    const inputCmd = args.shift().toLowerCase();

    const cmd = Object.values(commands).find(c =>
        c.name === inputCmd || c.aliases.includes(inputCmd)
    );

    if (!cmd) return;

    // 🎵 PLAY
    if (cmd.name === "play") {
        const query = args.join(" ");
        if (!query) return message.reply("❌ Provide a song name or URL");

        const vc = message.member.voice.channel;
        if (!vc) return message.reply("❌ Join a voice channel first");

        connection = joinVoiceChannel({
            channelId: vc.id,
            guildId: vc.guild.id,
            adapterCreator: vc.guild.voiceAdapterCreator
        });

        queue.push(query);
        message.reply(`🎶 Added: ${query}`);

        if (player.state.status !== AudioPlayerStatus.Playing) {
            playNext(message);
        }
    }

    // ⏸ PAUSE
    if (cmd.name === "pause") {
        player.pause();
        message.reply("⏸ Paused");
    }

    // ▶️ RESUME
    if (cmd.name === "resume") {
        player.unpause();
        message.reply("▶️ Resumed");
    }

    // ⏭ SKIP
    if (cmd.name === "skip") {
        player.stop();
        message.reply("⏭ Skipped");
    }

    // ⏹ STOP
    if (cmd.name === "stop") {
        queue = [];
        player.stop();
        if (connection) connection.destroy();
        message.reply("⏹ Stopped & cleared queue");
    }
});

async function playNext(message) {
    if (queue.length === 0) return;

    const url = queue.shift();

    const stream = await play.stream(url);

    const resource = createAudioResource(stream.stream, {
        inputType: stream.type
    });

    player.play(resource);
    connection.subscribe(player);

    message.channel.send(`▶️ Now Playing: ${url}`);

    player.once(AudioPlayerStatus.Idle, () => {
        playNext(message);
    });
}

client.login(TOKEN);
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  REST,
  Routes,
  SlashCommandBuilder
} = require('discord.js');

const { loadData, saveData } = require('./config');
const { sendNextMatch, generateBracketTree } = require('./tournament');
const { createTicket } = require('./ticket');
const express = require('express');

const app = express();
app.get('/', (req, res) => res.status(200).send('Bot is Online'));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const commands = [

  new SlashCommandBuilder().setName('nyan').setDescription('냥냥'),

  new SlashCommandBuilder()
    .setName('tournament')
    .setDescription('Start tournament')
    .addStringOption(o =>
      o.setName('participants')
        .setDescription('Participants separated by space')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('tree')
    .setDescription('Show tournament bracket')
    .addStringOption(o =>
      o.setName('id')
        .setDescription('Tournament ID')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('list')
    .setDescription('List active tournaments'),

  new SlashCommandBuilder()
    .setName('team')
    .setDescription('Create team role')
    .addStringOption(o =>
      o.setName('name')
        .setDescription('Team name')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('inteam')
    .setDescription('Add user to team')
    .addUserOption(o =>
      o.setName('target')
        .setDescription('User')
        .setRequired(true)
    )
    .addRoleOption(o =>
      o.setName('role')
        .setDescription('Role')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn user')
    .addUserOption(o =>
      o.setName('target')
        .setDescription('Target')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('Remove warning')
    .addUserOption(o =>
      o.setName('target')
        .setDescription('Target')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('checkwarn')
    .setDescription('Check warnings')
    .addUserOption(o =>
      o.setName('target')
        .setDescription('Target')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('mywarn')
    .setDescription('Check my warnings'),

  new SlashCommandBuilder()
    .setName('setup-ticket')
    .setDescription('Setup ticket system')

].map(c => c.toJSON());


client.once('ready', async () => {

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    { body: commands }
  );

  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  try {

    let data = loadData();
    if (!data.tournaments) data.tournaments = {};
    if (!data.warnings) data.warnings = {};

    if (interaction.isChatInputCommand()) {

      const { commandName, options, member, guild, channel, user } = interaction;

      // nyan
      if (commandName === 'nyan')
        return interaction.reply('냥냥냥냐냐냥!');

//시발 존나 힘들다
      if (commandName === 'tournament') {

        const input = options.getString('participants')
          .split(/\s+/)
          .filter(Boolean);

        if (input.length < 2)
          return interaction.reply({ content: 'At least 2 participants required', ephemeral: true });

        const shuffled = input.sort(() => Math.random() - 0.5);
        const tId = interaction.id;

        data.tournaments[tId] = {
          participants: shuffled,
          winners: [],
          matchIndex: 0
        };

        saveData(data);

        const tree = generateBracketTree(shuffled, 0, false);

        await interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle('🏁 Tournament Started')
              .setDescription(tree)
              .setColor('#5865F2')
          ]
        });

        return sendNextMatch(channel, tId);
      }

      if (commandName === 'tree') {
        const tId = options.getString('id');
        const t = data.tournaments[tId];

        if (!t)
          return interaction.reply({ content: 'Tournament not found', ephemeral: true });

        const tree = generateBracketTree(t.participants, t.matchIndex);

        return interaction.reply({ embeds: [new EmbedBuilder().setTitle(`Tournament ID: ${tId}`).setDescription(tree).setColor('#5865F2')] });
      }


      // 리스트
      if (commandName === 'list') {
        const ids = Object.keys(data.tournaments);

        if (ids.length === 0)
          return interaction.reply('No active tournaments');

        const embed = new EmbedBuilder().setTitle('Active Tournaments');

        ids.forEach(id => {
          embed.addFields({
            name: `ID: ${id}`,
            value: `Participants: ${data.tournaments[id].participants.length}`
          });
        });

        return interaction.reply({ embeds: [embed] });
      }

      if (commandName === 'team') {
        if (!member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const role = await guild.roles.create({
          name: options.getString('name'),
          color: '#3498db'
        });

        return interaction.reply(`✅ Role **${role.name}** created`);
      }

      if (commandName === 'inteam') {
        if (!member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const target = options.getMember('target');
        const role = options.getRole('role');

        await target.roles.add(role);
        return interaction.reply(`✅ Added to team`);
      }

      if (commandName === 'warn') {

        if (!member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const target = options.getMember('target');

        data.warnings[target.id] = (data.warnings[target.id] || 0) + 1;
        saveData(data);

        if (data.warnings[target.id] >= 3) {
          await target.kick('3 warnings');
          delete data.warnings[target.id];
          saveData(data);
          return interaction.reply(`${target.user.tag} kicked (3 warnings)`);
        }

        return interaction.reply(`${target.user.tag} warned (${data.warnings[target.id]}/3)`);
      }


      if (commandName === 'unwarn') {
        if (!member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const target = options.getMember('target');
        data.warnings[target.id] = Math.max((data.warnings[target.id] || 0) - 1, 0);
        saveData(data);

        return interaction.reply(`Warning removed. (${data.warnings[target.id]}/3)`);
      }


      if (commandName === 'checkwarn') {
        const target = options.getMember('target');
        const count = data.warnings[target.id] || 0;
        return interaction.reply(`${target.user.tag} has ${count} warning(s).`);
      }


      if (commandName === 'mywarn') {
        const count = data.warnings[user.id] || 0;
        return interaction.reply(`You have ${count} warning(s).`);
      }

      if (commandName === 'setup-ticket') {

        if (!member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const embed = new EmbedBuilder()
          .setTitle('🎫 Support Ticket')
          .setDescription('Press the button below to create a ticket.')
          .setColor('#5865F2');

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('open_ticket')
            .setLabel('Open Ticket')
            .setStyle(ButtonStyle.Primary)
        );

        return interaction.reply({ embeds: [embed], components: [row] });
      }

    }

    if (interaction.isButton()) {

      if (interaction.customId.startsWith('win_')) {

        if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator))
          return interaction.reply({ content: 'No Permission', ephemeral: true });

        const [_, tId, side] = interaction.customId.split('_');
        const t = data.tournaments[tId];

        if (!t || t.matchIndex >= t.participants.length)
          return interaction.reply({ content: 'Match already processed', ephemeral: true });

        const winner = side === 'left'
          ? t.participants[t.matchIndex]
          : t.participants[t.matchIndex + 1];

        t.winners.push(winner);
        t.matchIndex += 2;
        saveData(data);

        await interaction.update({
          content: `✅ Result: **${winner}** wins`,
          embeds: [],
          components: []
        });

        return sendNextMatch(interaction.channel, tId);
      }

      if (interaction.customId === 'open_ticket') {
        const ch = await createTicket(interaction);
        if (ch)
          return interaction.reply({ content: `✅ Ticket created: ${ch}`, ephemeral: true });
      }

      if (interaction.customId === 'close_ticket') {
        await interaction.reply('Closing in 5 seconds...');
        setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
      }
    }

  } catch (err) {
    console.error("❌ Error:", err);
  }
});


// ===============================
app.listen(3000, () => {
  console.log('✅ Web server ready');
  client.login(process.env.DISCORD_TOKEN);
});
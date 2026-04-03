const {
  ChannelType,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');

async function createTicket(interaction) {
  const guild = interaction.guild;
  const user = interaction.user;

  try {

    const channel = await guild.channels.create({
      name: `ticket-${user.username}`,
      type: ChannelType.GuildText,
      permissionOverwrites: [
        {
          id: guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel],
        },
        {
          id: user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory
          ],
        }
      ],
    });

    // 관리자 역할만 허용
    const adminRoles = guild.roles.cache.filter(role =>
      role.permissions.has(PermissionsBitField.Flags.Administrator)
    );

    for (const role of adminRoles.values()) {
      await channel.permissionOverwrites.edit(role.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true
      });
    }

    const embed = new EmbedBuilder()
      .setTitle('🎫 Ticket Created')
      .setDescription(`Hello ${user}\nExplain your issue here.\nAdministrators will assist you.`)
      .setColor('#00FF00');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('close_ticket')
        .setLabel('Close Ticket')
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: `${user}`,
      embeds: [embed],
      components: [row]
    });

    return channel;

  } catch (err) {
    console.error("Ticket Error:", err);
    return null;
  }
}

module.exports = { createTicket };
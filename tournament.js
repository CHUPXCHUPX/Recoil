const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { loadData, saveData } = require('./config');

function generateBracketTree(participants, matchIndex, showMarker = true) {
  let bracketVisual = "```\nTOURNAMENT PROGRESS\n==================\n\n";

  for (let i = 0; i < participants.length; i += 2) {
    const p1 = participants[i];
    const p2 = participants[i + 1] || "[null]";

    // 진행 중 매치 표시
    const marker = showMarker && (i === matchIndex) ? "> " : "  ";

    bracketVisual += `${marker}${p1.padEnd(12, ' ')} ──┐\n`;
    bracketVisual += `                 ├─ Match ${Math.floor(i / 2) + 1}\n`;
    bracketVisual += `${marker}${p2.padEnd(12, ' ')} ──┘\n\n`;
  }

  bracketVisual += "```";
  return bracketVisual;
}

async function sendNextMatch(channel, tId) {
  let data = loadData();
  if (!data.tournaments) data.tournaments = {};

  const t = data.tournaments[tId];
  if (!t) return;

  if (t.matchIndex >= t.participants.length) {
    if (t.winners.length === 1) {
      const winner = t.winners[0];
      delete data.tournaments[tId];
      saveData(data);
      return channel.send(`# Tournament Finished\nFinal Winner: **${winner}**`);
    }

    // 다음 라운드 시작
    t.participants = [...t.winners];
    t.winners = [];
    t.matchIndex = 0;
    saveData(data);

    await channel.send(`**Next Round Started!**\nParticipants: ${t.participants.join(', ')}`);
    return sendNextMatch(channel, tId);
  }

  if (!t.participants[t.matchIndex + 1] || t.participants[t.matchIndex + 1] === "[null]") {
    const lucky = t.participants[t.matchIndex];
    t.winners.push(lucky);
    t.matchIndex += 2;
    saveData(data);

    await channel.send(`**${lucky}** advances automatically due to [null] match`);
    return sendNextMatch(channel, tId);
  }

  const p1 = t.participants[t.matchIndex];
  const p2 = t.participants[t.matchIndex + 1];

  const tree = generateBracketTree(t.participants, t.matchIndex);

  const embed = new EmbedBuilder()
    .setTitle('Match in Progress')
    .setDescription(`${tree}\nSelect the winner between **${p1}** and **${p2}**`)
    .setFooter({ text: `Tournament ID: ${tId}` })
    .setColor('#5865F2');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`win_${tId}_left`)
      .setLabel(p1)
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId(`win_${tId}_right`)
      .setLabel(p2)
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({ embeds: [embed], components: [row] });
}

module.exports = {
  sendNextMatch,
  generateBracketTree
};
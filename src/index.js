require("dotenv").config();
const {
  Client, GatewayIntentBits, Partials, PermissionFlagsBits, ChannelType,
  MessageFlags,
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  AttachmentBuilder, PermissionsBitField
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages],
  partials: [Partials.Channel]
});

const JOIN_WINDOW_MS = 20_000;
const RAID_JOIN_THRESHOLD = 8;
const RAID_ALERT_COOLDOWN_MS = 60_000;
const recentJoins = new Map();
const lastRaidAlert = new Map();
const honeypotActionsInProgress = new Set();
const EPHEMERAL = { flags: MessageFlags.Ephemeral };

async function deferEphemeralWithRetry(interaction) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await interaction.deferReply(EPHEMERAL);
    } catch (error) {
      const temporaryServerError = [500, 502, 503, 504].includes(error.status);
      if (!temporaryServerError || attempt >= 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 400));
    }
  }
}

const SELF_ROLE_DEFS = [
  { id: "announcements-general", name: "🔔・Announcements", label: "General announcements", emoji: "🔔" },
  { id: "announcements-flipper", name: "📡・Flipper Announcements", label: "Flipper announcements", emoji: "📡" },
  { id: "announcements-m5stick", name: "📟・M5Stick Announcements", label: "M5Stick announcements", emoji: "📟" },
  { id: "announcements-tembed", name: "🧩・T-Embed Announcements", label: "T-Embed announcements", emoji: "🧩" },
  { id: "announcements-esp32", name: "🔌・ESP32 Announcements", label: "ESP32 announcements", emoji: "🔌" },
  { id: "device-flipper", name: "📡・Flipper Zero", label: "Flipper Zero", emoji: "📡" },
  { id: "device-m5stick", name: "📟・M5Stick", label: "M5Stick", emoji: "📟" },
  { id: "device-tembed", name: "🧩・T-Embed", label: "T-Embed", emoji: "🧩" },
  { id: "device-esp32", name: "🔌・ESP32", label: "ESP32", emoji: "🔌" },
  { id: "interest-coding", name: "💻・Coding", label: "Coding", emoji: "💻" },
  { id: "interest-python", name: "🐍・Python", label: "Python", emoji: "🐍" },
  { id: "interest-webdev", name: "🌐・Web Dev", label: "Web development", emoji: "🌐" },
  { id: "interest-gaming", name: "🎮・Gaming", label: "Gaming", emoji: "🎮" },
  { id: "interest-nightowl", name: "🌙・Night Owl", label: "Night owl", emoji: "🌙" }
];

const SERVER_LAYOUT = [
  { name: "📌・INFORMATION", items: [["text", "👋・welcome"], ["text", "📜・rules"], ["text", "📢・announcements"], ["text", "🎭・get-roles"], ["text", "📊・server-status"], ["text", "❓・faq"], ["text", "🧭・server-guide"], ["forum", "💡・getting-started"]] },
  { name: "📥・DOWNLOAD CENTER", items: [["text", "📢・download-updates"], ["forum", "⭐・featured-downloads"], ["forum", "🛠️・general-tools"], ["forum", "🤖・bots-and-utilities"], ["forum", "📦・resources"], ["forum", "📚・download-guides"], ["text", "🗃️・download-archive"]] },
  { name: "📡・FLIPPER ZERO", items: [["text", "📢・flipper-news"], ["forum", "📥・script-releases"], ["forum", "💻・script-development"], ["forum", "🆘・flipper-help"], ["text", "📸・flipper-showcase"], ["text", "💬・flipper-chat"], ["voice", "🔊・flipper-voice"], ["forum", "📚・flipper-guides"], ["text", "🧰・flipper-resources"]] },
  { name: "📟・M5STICK S3", items: [["text", "📢・m5stick-news"], ["forum", "📥・m5stick-releases"], ["forum", "💻・m5stick-firmware"], ["forum", "🆘・m5stick-help"], ["text", "📸・m5stick-showcase"], ["text", "💬・m5stick-chat"], ["voice", "🔊・m5stick-voice"], ["forum", "📚・m5stick-guides"], ["text", "🧰・m5stick-resources"]] },
  { name: "🧩・T-EMBED", items: [["text", "📢・t-embed-news"], ["forum", "📥・t-embed-releases"], ["forum", "💻・t-embed-firmware"], ["forum", "🆘・t-embed-help"], ["text", "📸・t-embed-showcase"], ["text", "💬・t-embed-chat"], ["voice", "🔊・t-embed-voice"], ["forum", "📚・t-embed-guides"], ["text", "🧰・t-embed-resources"]] },
  { name: "🔌・ESP32", items: [["text", "📢・esp32-news"], ["forum", "📥・esp32-releases"], ["forum", "💻・esp32-projects"], ["forum", "🆘・esp32-help"], ["text", "📸・esp32-showcase"], ["text", "💬・esp32-chat"], ["voice", "🔊・esp32-voice"], ["forum", "📚・esp32-guides"], ["text", "🧰・esp32-resources"]] },
  { name: "💻・DEVELOPMENT", items: [["text", "💬・coding-chat"], ["text", "🐍・python"], ["text", "🌐・web-development"], ["forum", "⚙️・programming-help"], ["forum", "🧠・ideas-and-projects"], ["forum", "🐛・bug-reports"], ["forum", "📚・tutorials"], ["forum", "🧩・code-snippets"], ["text", "🗂️・project-resources"]] },
  { name: "🆘・SUPPORT CENTER", items: [["text", "🎫・open-a-ticket"], ["text", "❓・community-help"], ["forum", "💡・suggestions"], ["voice", "🔊・support-room"], ["voice", "⏳・waiting-room"], ["forum", "📚・troubleshooting-guides"], ["text", "📝・support-updates"]] },
  { name: "🌍・COMMUNITY", items: [["text", "💬・general-chat"], ["text", "📸・community-showcase"], ["text", "😂・memes"], ["text", "🤝・partnerships"], ["text", "📊・polls"], ["voice", "🔊・general-voice"], ["voice", "🎮・gaming-voice"], ["voice", "🌙・chill-zone"], ["forum", "📥・community-downloads"], ["text", "👋・introductions"], ["forum", "💡・community-suggestions"], ["text", "💬・off-topic"]] },
  { name: "🛡️・STAFF CENTER", private: "staff", items: [["text", "💬・staff-chat"], ["text", "📋・staff-logs"], ["text", "🚨・mod-reports"], ["text", "📝・staff-notes"], ["voice", "🔊・staff-voice"], ["text", "🗓️・staff-planning"]] },
  { name: "👑・MANAGEMENT", private: "management", items: [["text", "💬・management-chat"], ["text", "📊・server-analytics"], ["text", "🤖・bot-logs"], ["voice", "🔊・management-voice"], ["text", "⚙️・server-planning"]] }
];

const MEMBER_READ_ONLY_CHANNELS = new Set([
  "👋・welcome", "📜・rules", "📢・announcements", "📊・server-status", "❓・faq",
  "📢・download-updates", "📢・flipper-news", "📢・m5stick-news", "📢・t-embed-news", "📢・esp32-news"
]);

const ROLE_PERMISSION_DEFS = [
  { name: "👑・Owner", permissions: [PermissionFlagsBits.Administrator] },
  { name: "⚜️・Co-Owner", permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog] },
  { name: "🤖・Bot", permissions: [] },
  { name: "🔱・Head Admin", permissions: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog] },
  { name: "🛡️・Admin", permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog] },
  { name: "🔨・Moderator", permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ModerateMembers] },
  { name: "🎧・Support Team", permissions: [] },
  { name: "🧪・Trial Moderator", permissions: [PermissionFlagsBits.ManageMessages] },
  { name: "📋・Community Manager", permissions: [] },
  { name: "📣・Event Team", permissions: [] },
  { name: "🎨・Content Creator", permissions: [] },
  { name: "💻・Developer", permissions: [] },
  { name: "🤝・Partner", permissions: [] },
  { name: "💎・Premium", permissions: [] },
  { name: "✅・Verified", permissions: [] },
  { name: "👤・Member", permissions: [] },
  { name: "📡・Flipper Zero", permissions: [] },
  { name: "📟・M5Stick", permissions: [] },
  { name: "🧩・T-Embed", permissions: [] },
  { name: "🔌・ESP32", permissions: [] },
  { name: "💻・Coding", permissions: [] },
  { name: "🐍・Python", permissions: [] },
  { name: "🌐・Web Dev", permissions: [] },
  { name: "🎮・Gaming", permissions: [] },
  { name: "🔔・Announcements", permissions: [] },
  { name: "📡・Flipper Announcements", permissions: [] },
  { name: "📟・M5Stick Announcements", permissions: [] },
  { name: "🧩・T-Embed Announcements", permissions: [] },
  { name: "🔌・ESP32 Announcements", permissions: [] },
  { name: "🌙・Night Owl", permissions: [] }
];

function isOwner(interaction) {
  return interaction.guild && interaction.user.id === interaction.guild.ownerId;
}

function hasPermission(interaction, permission) {
  return isOwner(interaction) || interaction.memberPermissions?.has(permission);
}

async function hasAdminAccess(interaction) {
  if (isOwner(interaction) || interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return true;
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const adminRoleNames = new Set(["🛡️・Admin", "🔱・Head Admin", "⚜️・Co-Owner", "👑・Owner"]);
  return Boolean(member?.roles.cache.some(role => adminRoleNames.has(role.name)));
}

async function hasStaffAccess(interaction) {
  if (await hasAdminAccess(interaction) || interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) return true;
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const staffRoleNames = new Set([
    "🎧・Support Team", "🔨・Moderator", "🧪・Trial Moderator",
    "📋・Community Manager", "📣・Event Team", "🎨・Content Creator", "💻・Developer"
  ]);
  return Boolean(member?.roles.cache.some(role => staffRoleNames.has(role.name)));
}

async function hasModerationStaffAccess(interaction) {
  if (await hasAdminAccess(interaction)) return true;
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const moderationRoleNames = new Set(["🔨・Moderator", "🧪・Trial Moderator"]);
  return Boolean(member?.roles.cache.some(role => moderationRoleNames.has(role.name)));
}

async function isSupport(interaction) {
  if (isOwner(interaction) || hasPermission(interaction, PermissionFlagsBits.ManageMessages)) return true;
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const supportRoleId = process.env.SUPPORT_ROLE_ID;
  const hasConfiguredRole = supportRoleId && member?.roles.cache.has(supportRoleId);
  const hasNamedRole = member?.roles?.cache?.some(role => role.name === "🎧・Support Team");
  return Boolean(hasConfiguredRole || hasNamedRole);
}

async function hasSupportRole(interaction) {
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const supportRoleId = process.env.SUPPORT_ROLE_ID;
  return Boolean(
    (supportRoleId && member?.roles.cache.has(supportRoleId)) ||
    member?.roles?.cache?.some(role => role.name === "🎧・Support Team")
  );
}

async function getTargetMember(interaction) {
  const user = interaction.options.getUser("user", true);
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new Error("This user is not in this server.");
  if (member.id === interaction.guild.ownerId) throw new Error("The server owner cannot be moderated.");
  if (member.id === interaction.user.id) throw new Error("You cannot moderate yourself.");

  const actor = await interaction.guild.members.fetch(interaction.user.id);
  const botMember = await interaction.guild.members.fetchMe();
  if (!isOwner(interaction) && actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
    throw new Error("Your highest role must be above the target member’s highest role.");
  }
  if (botMember.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
    throw new Error("The bot’s highest role must be above the target member’s highest role.");
  }
  return { user, member };
}

function auditReason(interaction) {
  const reason = interaction.options.getString("reason") || "No reason provided";
  return `${reason} | by ${interaction.user.tag} (${interaction.user.id})`.slice(0, 512);
}

async function assignJoinRole(member, envName, fallbackName) {
  const configuredRoleId = process.env[envName];
  const role = (configuredRoleId && await member.guild.roles.fetch(configuredRoleId).catch(() => null))
    || member.guild.roles.cache.find(candidate => candidate.name === fallbackName);
  if (!role) {
    console.warn(`Could not find ${fallbackName} role for ${member.user.tag}. Set ${envName} in .env.`);
    return false;
  }
  if (member.roles.cache.has(role.id)) return true;
  await member.roles.add(role, `Auto-assigned to joining ${member.user.bot ? "bot" : "member"}`);
  return true;
}

async function findWelcomeChannel(guild) {
  const channelId = process.env.WELCOME_CHANNEL_ID;
  return (channelId && await guild.channels.fetch(channelId).catch(() => null))
    || guild.channels.cache.find(candidate => candidate.name === "👋・welcome" && candidate.isTextBased());
}

async function sendWelcomeMessage(member) {
  const channel = await findWelcomeChannel(member.guild);
  if (!channel?.isTextBased()) {
    console.warn(`Could not find a welcome channel for ${member.guild.name}. Set WELCOME_CHANNEL_ID in .env.`);
    return;
  }
  await channel.send({
    content: `👋 Welcome <@${member.id}> to **${member.guild.name}**! You are member **${member.guild.memberCount}**.`,
    allowedMentions: { parse: [], users: [member.id] }
  });
}

async function sendLeaveMessage(member) {
  const channel = await findWelcomeChannel(member.guild);
  if (!channel?.isTextBased()) {
    console.warn(`Could not find a welcome channel for ${member.guild.name}. Set WELCOME_CHANNEL_ID in .env.`);
    return;
  }
  await channel.send({
    content: `👋 **${member.user.tag}** left the server. There are now **${member.guild.memberCount} members**.`,
    allowedMentions: { parse: [] }
  });
}

async function handleHoneypotMessage(message) {
  const honeypotChannelId = process.env.HONEYPOT_CHANNEL_ID;
  if (!honeypotChannelId || message.channelId !== honeypotChannelId || message.author.id === client.user.id || message.webhookId) return;

  let deletionResult = "message deleted";
  try {
    await message.delete();
  } catch (error) {
    deletionResult = error.code === 10008 ? "message was already removed" : `message deletion failed: ${error.message}`;
  }
  if (honeypotActionsInProgress.has(message.author.id)) return;

  honeypotActionsInProgress.add(message.author.id);
  try {
    const member = await message.guild.members.fetch(message.author.id).catch(() => null);
    if (!member) return;

    const reason = `Honeypot triggered in #${message.channel.name} (${message.channel.id}); message ${message.id}`;
    const results = [deletionResult];
    try {
      if (!member.moderatable) throw new Error("Bot cannot timeout this member; check Moderate Members and role hierarchy.");
      await member.timeout(24 * 60 * 60 * 1000, reason);
      results.push("24-hour timeout applied");
    } catch (error) {
      results.push(`timeout failed: ${error.message}`);
    }

    try {
      if (!member.kickable) throw new Error("Bot cannot kick this member; check Kick Members and role hierarchy.");
      await member.kick(reason);
      results.push("member kicked");
    } catch (error) {
      results.push(`kick failed: ${error.message}`);
    }

    const report = `🪤 Honeypot triggered by ${message.author.tag} (${message.author.id}) in #${message.channel.name}: ${results.join("; ")}.`;
    console.warn(report);
    const logChannelId = process.env.MOD_LOG_CHANNEL_ID;
    if (logChannelId) {
      const logChannel = await message.guild.channels.fetch(logChannelId).catch(() => null);
      if (logChannel?.isTextBased()) {
        await logChannel.send({ content: report, allowedMentions: { parse: [] } }).catch(console.error);
      }
    }
  } finally {
    honeypotActionsInProgress.delete(message.author.id);
  }
}

async function runModeration(interaction) {
  if (!await hasModerationStaffAccess(interaction)) {
    return interaction.reply({ content: "Only Admins and Moderators can use moderation commands.", ...EPHEMERAL });
  }

  try {
    const reason = auditReason(interaction);
    if (interaction.commandName === "unban") {
      const userId = interaction.options.getString("user-id", true).trim();
      if (!/^\d{17,20}$/.test(userId)) throw new Error("Enter a valid Discord user ID (17–20 digits).");
      const botMember = await interaction.guild.members.fetchMe();
      if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) throw new Error("I need the Ban Members permission to unban users.");
      const ban = await interaction.guild.bans.fetch(userId).catch(error => {
        if (error.code === 10026 || error.status === 404) return null;
        throw error;
      });
      if (!ban) throw new Error("That user is not currently banned from this server.");
      await interaction.guild.bans.remove(userId, reason);
      return interaction.reply({ content: `✅ ${ban.user.tag} was unbanned. Reason: ${reason}`, ...EPHEMERAL });
    }

    const { user, member } = await getTargetMember(interaction);
    if (interaction.commandName === "kick") {
      if (!member.kickable) throw new Error("The bot cannot kick this user. Check the role hierarchy and bot permissions.");
      await member.kick(reason);
      return interaction.reply({ content: `👢 ${user.tag} was kicked. Reason: ${reason}`, ...EPHEMERAL });
    }
    if (interaction.commandName === "timeout") {
      if (!member.moderatable) throw new Error("The bot cannot timeout this user. Check the role hierarchy and bot permissions.");
      const minutes = interaction.options.getInteger("minutes", true);
      await member.timeout(minutes * 60_000, reason);
      return interaction.reply({ content: `⏱️ ${user.tag} was timed out for ${minutes} minutes. Reason: ${reason}`, ...EPHEMERAL });
    }
    if (interaction.commandName === "untimeout") {
      if (!member.communicationDisabledUntilTimestamp) throw new Error("This member does not have an active timeout.");
      if (!member.moderatable) throw new Error("The bot cannot remove this timeout. Check its role hierarchy and Moderate Members permission.");
      await member.timeout(null, reason);
      return interaction.reply({ content: `✅ The timeout was removed from ${user.tag}. Reason: ${reason}`, ...EPHEMERAL });
    }
    if (interaction.commandName === "ban") {
      if (!member.bannable) throw new Error("The bot cannot ban this user. Check the role hierarchy and bot permissions.");
      await member.ban({ reason });
      return interaction.reply({ content: `🔨 ${user.tag} was banned. Reason: ${reason}`, ...EPHEMERAL });
    }
  } catch (error) {
    return interaction.reply({ content: `Action failed: ${error.message}`, ...EPHEMERAL });
  }
}

function makeTicketPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle("👻 GHOST MODZZ SUPPORT")
    .setDescription("Choose a category below. A private channel will be created for you and the support team.")
    .addFields(
      { name: "🛠️ Support", value: "Questions about the server, devices, or downloads" },
      { name: "🐛 Script issue", value: "A script is not working as expected" },
      { name: "📩 Other", value: "Other private requests" }
    );
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ghost_ticket_create")
    .setPlaceholder("Choose a ticket category")
    .addOptions(
      { label: "Support", description: "Questions and general help", value: "support", emoji: "🛠️" },
      { label: "Script is not working", description: "Report an error or problem with a script", value: "script", emoji: "🐛" },
      { label: "Other", description: "Another private request", value: "other", emoji: "📩" }
    );
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] };
}

function makeSelfRolePanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle("🎭 Choose your roles")
    .setDescription("Click a button to add a role. Click it again to remove it. Choose announcement roles to receive updates about the topics you care about. These roles do not grant staff permissions.");
  const rows = [];
  for (let index = 0; index < SELF_ROLE_DEFS.length; index += 5) {
    const buttons = SELF_ROLE_DEFS.slice(index, index + 5).map(def =>
      new ButtonBuilder()
        .setCustomId(`ghost_selfrole:${def.id}`)
        .setLabel(def.label)
        .setEmoji(def.emoji)
        .setStyle(ButtonStyle.Secondary)
    );
    rows.push(new ActionRowBuilder().addComponents(buttons));
  }
  return { embeds: [embed], components: rows };
}

async function toggleSelfRole(interaction) {
  const roleKey = interaction.customId.slice("ghost_selfrole:".length);
  const definition = SELF_ROLE_DEFS.find(def => def.id === roleKey);
  if (!definition) return interaction.reply({ content: "That self-role button is not recognized.", ...EPHEMERAL });

  const role = interaction.guild.roles.cache.find(candidate => candidate.name === definition.name);
  if (!role) {
    return interaction.reply({ content: `The ${definition.label} role is missing. Please contact the server staff.`, ...EPHEMERAL });
  }
  if (role.managed || role.permissions.bitfield !== 0n) {
    return interaction.reply({ content: "This role is not configured as a safe self-role. Please contact the server staff.", ...EPHEMERAL });
  }

  const botMember = await interaction.guild.members.fetchMe();
  if (!role.editable || botMember.roles.highest.comparePositionTo(role) <= 0) {
    return interaction.reply({ content: "I cannot manage this role. Move my highest role above it and grant me Manage Roles.", ...EPHEMERAL });
  }
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, "Member removed a self-role");
    return interaction.reply({ content: `Removed the **${definition.label}** role.`, ...EPHEMERAL });
  }
  await member.roles.add(role, "Member selected a self-role");
  return interaction.reply({ content: `Added the **${definition.label}** role.`, ...EPHEMERAL });
}

function serverSetupOverwrites(guild, botMember, accessLevel) {
  const everyone = accessLevel
    ? { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }
    : {
        id: guild.roles.everyone.id,
        allow: [
          PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory
        ],
        deny: [
          PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads,
          PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak, PermissionFlagsBits.Stream
        ]
      };
  const staffRoleNames = accessLevel === "management"
    ? ["📋・Community Manager", "💻・Developer", "🛡️・Admin", "🔱・Head Admin", "⚜️・Co-Owner", "👑・Owner"]
    : ["🎧・Support Team", "🔨・Moderator", "🧪・Trial Moderator", "📋・Community Manager", "🛡️・Admin", "🔱・Head Admin", "⚜️・Co-Owner", "👑・Owner"];
  const staffPermissions = [
    PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads,
    PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.Connect,
    PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.ManageMessages,
    PermissionFlagsBits.ManageThreads
  ];
  const overwrites = [everyone];
  for (const roleName of staffRoleNames) {
    const role = guild.roles.cache.find(candidate => candidate.name === roleName);
    if (role) overwrites.push({ id: role.id, allow: staffPermissions });
  }
  overwrites.push({
    id: botMember.id,
    allow: [
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads,
      PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.Connect,
      PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.ManageChannels,
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageThreads
    ]
  });
  const botRole = guild.roles.cache.find(role => role.name === "🤖・Bot");
  if (botRole && botRole.id !== botMember.id) overwrites.push({ id: botRole.id, allow: staffPermissions });
  return overwrites;
}

function serverChannelOverwrites(guild, botMember, accessLevel, categoryName, kind, channelName) {
  const overwrites = serverSetupOverwrites(guild, botMember, accessLevel);

  if (kind === "voice") {
    const everyone = overwrites.find(overwrite => overwrite.id === guild.roles.everyone.id);
    const voiceJoinPermissions = [
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.UseVAD
    ];
    everyone.allow = [...new Set([...(everyone.allow || []), ...voiceJoinPermissions])];
    everyone.deny = (everyone.deny || []).filter(permission => !voiceJoinPermissions.includes(permission));
    return overwrites;
  }

  if (accessLevel || categoryName !== "🌍・COMMUNITY" || MEMBER_READ_ONLY_CHANNELS.has(channelName)) return overwrites;

  const memberRole = guild.roles.cache.find(role => role.name === "👤・Member");
  if (!memberRole) return overwrites;

  const memberPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads, PermissionFlagsBits.CreatePublicThreads];
  overwrites.push({ id: memberRole.id, allow: memberPermissions });
  return overwrites;
}

async function setupServerStructure(guild) {
  await guild.roles.fetch();
  let channels = await guild.channels.fetch();
  const botMember = await guild.members.fetchMe();
  const typeMap = {
    text: ChannelType.GuildText,
    forum: ChannelType.GuildForum,
    voice: ChannelType.GuildVoice
  };
  const counts = { categoriesCreated: 0, categoriesUpdated: 0, channelsCreated: 0, channelsSynced: 0, conflicts: 0 };

  for (const categoryDef of SERVER_LAYOUT) {
    const overwrites = serverSetupOverwrites(guild, botMember, categoryDef.private || null);
    let category = channels.find(channel => channel.type === ChannelType.GuildCategory && channel.name === categoryDef.name);
    if (category) {
      await category.permissionOverwrites.set(overwrites, "GHOST MODZZ server structure setup");
      counts.categoriesUpdated++;
    } else {
      category = await guild.channels.create({
        name: categoryDef.name,
        type: ChannelType.GuildCategory,
        permissionOverwrites: overwrites,
        reason: "GHOST MODZZ server structure setup"
      });
      channels.set(category.id, category);
      counts.categoriesCreated++;
    }

    for (const [kind, name] of categoryDef.items) {
      const expectedType = typeMap[kind];
      const channelOverwrites = serverChannelOverwrites(guild, botMember, categoryDef.private || null, categoryDef.name, kind, name);
      const existing = channels.find(channel => channel.parentId === category.id && channel.name === name);
      if (existing) {
        if (existing.type !== expectedType) {
          counts.conflicts++;
          continue;
        }
        await existing.permissionOverwrites.set(channelOverwrites, "GHOST MODZZ server structure setup");
        counts.channelsSynced++;
        continue;
      }

      const options = {
        name,
        type: expectedType,
        parent: category.id,
        permissionOverwrites: channelOverwrites,
        reason: "GHOST MODZZ server structure setup"
      };
      if (kind === "forum") {
        options.topic = "Share authorized projects, clear descriptions, version details, and compatibility notes.";
        options.defaultAutoArchiveDuration = 10080;
      }
      const channel = await guild.channels.create(options);
      channels.set(channel.id, channel);
      counts.channelsCreated++;
    }
  }
  return counts;
}

function permissionOverwritesMatch(actualOverwrites, expectedOverwrites) {
  if (actualOverwrites.size !== expectedOverwrites.length) return false;
  const actual = new Map([...actualOverwrites.values()].map(overwrite => [
    overwrite.id,
    `${overwrite.allow.bitfield}:${overwrite.deny.bitfield}`
  ]));
  const expected = new Map(expectedOverwrites.map(overwrite => {
    const allow = new PermissionsBitField(overwrite.allow || []).bitfield;
    const deny = new PermissionsBitField(overwrite.deny || []).bitfield;
    return [overwrite.id, `${allow}:${deny}`];
  }));
  if (actual.size !== expected.size) return false;
  for (const [id, value] of expected) if (actual.get(id) !== value) return false;
  return true;
}

async function checkServerPermissions(guild, fix) {
  await guild.roles.fetch();
  const channels = await guild.channels.fetch();
  const botMember = await guild.members.fetchMe();
  const report = {
    rolesChecked: 0, rolesIncorrect: 0, rolesFixed: 0,
    categoriesChecked: 0, categoriesIncorrect: 0, categoriesFixed: 0,
    channelsChecked: 0, channelsIncorrect: 0, channelsFixed: 0,
    missingRoles: 0, missingCategories: 0, missingChannels: 0,
    conflicts: 0, unfixable: 0
  };

  for (const definition of ROLE_PERMISSION_DEFS) {
    const role = guild.roles.cache.find(candidate => candidate.name === definition.name);
    if (!role) {
      report.missingRoles++;
      continue;
    }
    report.rolesChecked++;
    const expected = new PermissionsBitField(definition.permissions).bitfield;
    if (role.permissions.bitfield === expected) continue;
    report.rolesIncorrect++;
    if (!fix) continue;
    if (!role.editable) {
      report.unfixable++;
      continue;
    }
    try {
      await role.edit({ permissions: definition.permissions }, "GHOST MODZZ permission check and repair");
      report.rolesFixed++;
    } catch (error) {
      report.unfixable++;
      console.error(`Could not repair permissions for role ${role.name}:`, error);
    }
  }

  const typeMap = { text: ChannelType.GuildText, forum: ChannelType.GuildForum, voice: ChannelType.GuildVoice };
  for (const categoryDefinition of SERVER_LAYOUT) {
    const category = channels.find(channel => channel.type === ChannelType.GuildCategory && channel.name === categoryDefinition.name);
    if (!category) {
      report.missingCategories++;
      report.missingChannels += categoryDefinition.items.length;
      continue;
    }
    const expected = serverSetupOverwrites(guild, botMember, categoryDefinition.private || null);
    report.categoriesChecked++;
    if (!permissionOverwritesMatch(category.permissionOverwrites.cache, expected)) {
      report.categoriesIncorrect++;
      if (fix) {
        try {
          await category.permissionOverwrites.set(expected, "GHOST MODZZ permission check and repair");
          report.categoriesFixed++;
        } catch (error) {
          report.unfixable++;
          console.error(`Could not repair permissions for category ${category.name}:`, error);
        }
      }
    }

    for (const [kind, name] of categoryDefinition.items) {
      const channel = channels.find(candidate => candidate.parentId === category.id && candidate.name === name);
      if (!channel) {
        report.missingChannels++;
        continue;
      }
      if (channel.type !== typeMap[kind]) {
        report.conflicts++;
        continue;
      }
      report.channelsChecked++;
      const channelExpected = serverChannelOverwrites(guild, botMember, categoryDefinition.private || null, categoryDefinition.name, kind, name);
      const mismatch = !permissionOverwritesMatch(channel.permissionOverwrites.cache, channelExpected);
      if (!mismatch) continue;
      report.channelsIncorrect++;
      if (!fix) continue;
      try {
        await channel.permissionOverwrites.set(channelExpected, "GHOST MODZZ permission check and repair");
        report.channelsFixed++;
      } catch (error) {
        report.unfixable++;
        console.error(`Could not repair permissions for channel ${channel.name}:`, error);
      }
    }
  }
  return report;
}

function makeTicketControls(claimedBy = null) {
  const claim = new ButtonBuilder()
    .setCustomId("ghost_ticket_claim")
    .setLabel(claimedBy ? `Claimed by: ${claimedBy}` : "Claim ticket")
    .setStyle(ButtonStyle.Primary)
    .setEmoji("🙋")
    .setDisabled(Boolean(claimedBy));
  const close = new ButtonBuilder()
    .setCustomId("ghost_ticket_close")
    .setLabel("Close ticket")
    .setStyle(ButtonStyle.Danger)
    .setEmoji("🔒");
  return new ActionRowBuilder().addComponents(claim, close);
}

function ticketOwnerId(channel) {
  if (!channel?.topic?.startsWith("ghost-ticket-open:")) return null;
  return channel.topic.split(":")[1] || null;
}

function ticketClaimedBy(channel) {
  if (!channel?.topic?.startsWith("ghost-ticket-open:")) return null;
  return channel.topic.split(":")[3] === "unclaimed" ? null : channel.topic.split(":")[3];
}

async function createTicket(interaction) {
  const guild = interaction.guild;
  await interaction.deferReply(EPHEMERAL);
  const existingChannels = await guild.channels.fetch();
  const existing = existingChannels.find(channel => ticketOwnerId(channel) === interaction.user.id);
  if (existing) {
    return interaction.editReply({ content: `You already have an open ticket: ${existing}` });
  }

  const type = interaction.values[0];
  const names = { support: "Support", script: "Script issue", other: "Other" };
  const categoryId = process.env.TICKET_CATEGORY_ID;
  const category = categoryId ? await guild.channels.fetch(categoryId).catch(() => null) : null;
  const supportRoleId = process.env.SUPPORT_ROLE_ID;
  const supportRole = (supportRoleId && guild.roles.cache.get(supportRoleId))
    || guild.roles.cache.find(role => role.name === "🎧・Support Team");
  const botMember = await guild.members.fetchMe();
  const safeName = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 35) || interaction.user.id.slice(-5);
  const ticket = await guild.channels.create({
    name: `ticket-${safeName}`.slice(0, 90),
    type: ChannelType.GuildText,
    ...(category?.type === ChannelType.GuildCategory ? { parent: category.id } : {}),
    topic: `ghost-ticket-open:${interaction.user.id}:${type}:unclaimed`,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
      { id: botMember.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.AttachFiles] },
      ...(supportRole ? [{ id: supportRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ManageMessages] }] : [])
    ],
    reason: `Support ticket for ${interaction.user.tag}`
  });

  const embed = new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle(`${names[type] || "Support"} Ticket`)
    .setDescription(`${interaction.user}, please describe your issue. For script problems, include the script name, device, firmware version, and error message.`)
    .setFooter({ text: `Opened by ${interaction.user.tag}` })
    .setTimestamp();
  await ticket.send({
    content: `${interaction.user}${supportRole ? ` <@&${supportRole.id}>` : ""}`,
    embeds: [embed],
    components: [makeTicketControls()]
  });
  return interaction.editReply({ content: `Your private ticket has been created: ${ticket}` });
}

async function buildTranscript(channel) {
  const messages = await channel.messages.fetch({ limit: 100 });
  const ordered = [...messages.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  const lines = ordered.map(message => {
    const time = new Date(message.createdTimestamp).toISOString();
    const text = message.content || "[No text content]";
    const files = [...message.attachments.values()].map(file => file.url).join(" ");
    const embeds = message.embeds.map(embed => embed.url || embed.title).filter(Boolean).join(" ");
    return `[${time}] ${message.author.tag} (${message.author.id}): ${text}${files ? ` | Files: ${files}` : ""}${embeds ? ` | Embeds: ${embeds}` : ""}`;
  });
  return Buffer.from(lines.join("\n") || "No messages in this ticket.", "utf8");
}

async function closeTicket(interaction) {
  const channel = interaction.channel;
  const ownerId = ticketOwnerId(channel);
  if (!ownerId) return interaction.reply({ content: "This is not an open ticket.", ...EPHEMERAL });
  if (!await hasSupportRole(interaction)) {
    return interaction.reply({ content: "Only members with the Support role can close tickets.", ...EPHEMERAL });
  }

  await interaction.deferReply(EPHEMERAL);
  const transcript = await buildTranscript(channel);
  const logChannelId = process.env.TICKET_LOG_CHANNEL_ID;
  if (logChannelId) {
    const logChannel = await interaction.guild.channels.fetch(logChannelId).catch(() => null);
    if (!logChannel?.isTextBased()) throw new Error("The ticket log channel is unavailable. The ticket will be kept.");
    await logChannel.send({
      embeds: [new EmbedBuilder().setColor(0x95A5A6).setTitle("Ticket closed").addFields(
        { name: "Channel", value: `${channel.name} (${channel.id})`, inline: true },
        { name: "Opened by", value: `<@${ownerId}>`, inline: true },
        { name: "Closed by", value: `${interaction.user}`, inline: true }
      ).setTimestamp()],
      files: [new AttachmentBuilder(transcript, { name: `transcript-${channel.id}.txt` })]
    });
  }

  await interaction.editReply({
    content: logChannelId
      ? "Ticket closed. The transcript was saved; the channel will now be deleted."
      : "Ticket closed. The transcript is attached to this message; the channel will now be deleted.",
    ...(!logChannelId ? { files: [new AttachmentBuilder(transcript, { name: `transcript-${channel.id}.txt` })] } : {})
  });
  try {
    await channel.delete(`Ticket closed by ${interaction.user.tag} (${interaction.user.id})`);
  } catch (error) {
    await interaction.editReply({ content: `The transcript was saved, but the ticket channel could not be deleted: ${error.message}` });
  }
}

async function postModAnnouncement(interaction, isRules = false) {
  if (!await hasAdminAccess(interaction)) {
    return interaction.reply({ content: "Only server admins can post announcements or rules.", ...EPHEMERAL });
  }
  const channel = interaction.options.getChannel("channel") || interaction.channel;
  if (!channel?.isTextBased() || channel.guildId !== interaction.guildId) {
    return interaction.reply({ content: "Choose a text channel on this server.", ...EPHEMERAL });
  }

  let embed;
  let announcementContent;
  let components = [];
  let allowedMentions = { parse: [] };
  if (isRules) {
    embed = new EmbedBuilder()
      .setColor(0x3498DB)
      .setTitle("📜 GHOST MODZZ — Server Rules")
      .setDescription([
        "**1. Be respectful.** No insults, harassment, discrimination, or threats.",
        "**2. No spam or raiding.** Do not flood chats, post unapproved ads, or share harmful links.",
        "**3. Protect privacy.** Do not share personal information, login details, or other people’s private messages.",
        "**4. Share safe, authorized projects.** No malware, password theft, or content designed to attack someone else’s devices or accounts.",
        "**5. Use the right channels.** Include your device, firmware, and error message when asking for support.",
        "**6. Check downloads.** Only share files you are allowed to distribute, and describe known risks and requirements.",
        "**7. Follow staff guidance.** Report issues through tickets and contact the team about rule violations."
      ].join("\n\n"))
      .setFooter({ text: "By staying on this server, you agree to follow these rules." });
  } else {
    const categories = {
      news: "📣 NEWS",
      update: "🔄 SERVER UPDATE",
      event: "🎉 EVENT",
      giveaway: "🎁 GIVEAWAY",
      maintenance: "🛠️ MAINTENANCE",
      release: "🧪 SCRIPT RELEASE",
      device: "📡 DEVICE UPDATE",
      important: "🚨 IMPORTANT",
      community: "💬 COMMUNITY",
      partnership: "🤝 PARTNERSHIP",
      poll: "📊 POLL"
    };
    const categoryValue = interaction.options.getString("category") || "news";
    const category = categories[categoryValue] || categories.news;
    const imageUrl = interaction.options.getString("image");
    const linkLabel = interaction.options.getString("link-label");
    const linkUrl = interaction.options.getString("link-url");
    if (Boolean(linkLabel) !== Boolean(linkUrl)) {
      return interaction.reply({ content: "You must provide both `link-label` and `link-url` for the link button.", ...EPHEMERAL });
    }
    for (const [label, value] of [["Image", imageUrl], ["Button link", linkUrl]]) {
      if (!value) continue;
      let parsed;
      try { parsed = new URL(value); } catch { parsed = null; }
      if (!parsed || !["http:", "https:"].includes(parsed.protocol)) {
        return interaction.reply({ content: `${label}: Enter a valid HTTP or HTTPS URL.`, ...EPHEMERAL });
      }
    }

    const title = interaction.options.getString("title", true);
    const message = interaction.options.getString("message", true);
    const footer = interaction.options.getString("footer") || "GHOST MODZZ • OFFICIAL COMMUNITY UPDATE";
    const timestamp = Math.floor(Date.now() / 1000);
    let audienceMention = "";
    if (categoryValue === "important") {
      audienceMention = "@everyone\n\n";
      allowedMentions = { parse: ["everyone"] };
    } else {
      const audience = interaction.options.getString("audience");
      if (!audience) {
        return interaction.reply({ content: "Choose an audience for this announcement. Only “Important” automatically pings everyone.", ...EPHEMERAL });
      }
      const roleSettings = {
        general: ["ANNOUNCEMENT_ROLE_GENERAL_ID", "General announcements"],
        flipper: ["ANNOUNCEMENT_ROLE_FLIPPER_ID", "Flipper Zero"],
        m5stick: ["ANNOUNCEMENT_ROLE_M5STICK_ID", "M5Stick"],
        tembed: ["ANNOUNCEMENT_ROLE_TEMBED_ID", "T-Embed"],
        esp32: ["ANNOUNCEMENT_ROLE_ESP32_ID", "ESP32"]
      };
      const [envName, audienceLabel] = roleSettings[audience] || [];
      const configuredRoleId = envName && process.env[envName];
      const role = configuredRoleId && await interaction.guild.roles.fetch(configuredRoleId).catch(() => null);
      if (!role) {
        return interaction.reply({ content: `The role ID for ${audienceLabel || audience} is missing from .env (${envName || "ANNOUNCEMENT_ROLE_*_ID"}).`, ...EPHEMERAL });
      }
      audienceMention = `<@&${role.id}>\n\n`;
      allowedMentions = { parse: [], roles: [role.id] };
    }
    announcementContent = `${audienceMention}# ${title}\n**${category} • ${interaction.guild.name}**\n\n${message}${imageUrl ? `\n\n${imageUrl}` : ""}\n\n-# ${footer} · <t:${timestamp}:F>`;
    if (announcementContent.length > 2000) {
      return interaction.reply({ content: "This announcement exceeds Discord’s message limit. Shorten the text, footer, or image URL.", ...EPHEMERAL });
    }
    if (linkLabel && linkUrl) {
      components = [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setLabel(linkLabel).setStyle(ButtonStyle.Link).setURL(linkUrl)
      )];
    }
  }

  await channel.send({
    ...(isRules ? { embeds: [embed] } : { content: announcementContent }),
    components,
    allowedMentions
  });
  return interaction.reply({ content: `${isRules ? "Rules" : "Announcement"} posted in ${channel}.`, ...EPHEMERAL });
}

function makeServerGuideEmbed() {
  return new EmbedBuilder()
    .setColor(0x3498DB)
    .setTitle("🧭 GHOST MODZZ — Server Guide")
    .setDescription([
      "Welcome to GHOST MODZZ! Use the channel that matches your topic and keep posts clear and respectful.",
      "",
      "**Getting started**",
      "• Read `📜・rules` and choose optional roles in `🎭・get-roles`.",
      "• Check `📢・announcements` and `📊・server-status` for staff updates.",
      "• Browse `📥・DOWNLOAD CENTER` for staff-posted downloads and guides.",
      "",
      "**Devices and help**",
      "• Device and development channels are staff-posted areas; members can read their guides, releases, and updates.",
      "• Open a private support ticket from `🎫・open-a-ticket` if you need help or want to ask a question.",
      "",
      "**Community**",
      "• Members can post in the `🌍・COMMUNITY` category, including community downloads, introductions, chat, and showcase.",
      "• Use `/feedback`'s panel in the feedback channel to send suggestions about the server."
    ].join("\n"))
    .setFooter({ text: "GHOST MODZZ • Server guide" })
    .setTimestamp();
}

function makeFAQEmbed() {
  return new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle("❓ GHOST MODZZ — FAQ")
    .addFields(
      { name: "How do I get member access?", value: "Human members receive the Member role automatically when they join. Use `🎭・get-roles` for optional roles." },
      { name: "Where can I post?", value: "Members can post in `🌍・COMMUNITY`. Other public categories are read-only for members and are posted in by staff." },
      { name: "How do I get support?", value: "Open a ticket in `🎫・open-a-ticket` and choose the closest topic. Share the device, version, and a clear description." },
      { name: "Where are downloads and device guides?", value: "Browse `📥・DOWNLOAD CENTER` and the Flipper Zero, M5Stick, T-Embed, or ESP32 categories." },
      { name: "How do I share feedback?", value: "Use the feedback panel, choose a star rating, and submit a title and message." },
      { name: "Where can I see service updates?", value: "The current state and any staff notes are shown in `📊・server-status`." }
    )
    .setFooter({ text: "Need more help? Open a support ticket." })
    .setTimestamp();
}

function makeServerStatusEmbed(status, details) {
  const statuses = {
    online: { label: "🟢 All systems operational", color: 0x2ECC71 },
    maintenance: { label: "🟡 Scheduled maintenance", color: 0xF1C40F },
    limited: { label: "🟠 Limited service", color: 0xE67E22 },
    outage: { label: "🔴 Service disruption", color: 0xE74C3C }
  };
  const current = statuses[status] || statuses.online;
  const defaultDetails = status === "online"
    ? "No additional update. All listed services are operating normally."
    : "No additional details provided by staff.";
  return new EmbedBuilder()
    .setColor(current.color)
    .setTitle("📊 GHOST MODZZ — Server Status")
    .addFields(
      { name: "Status", value: current.label },
      { name: "Staff update", value: details || defaultDetails }
    )
    .setFooter({ text: `Updated by ${client.user.username}` })
    .setTimestamp();
}

async function upsertManagedInfoMessage(guild, channelName, embed) {
  await guild.channels.fetch();
  const channel = guild.channels.cache.find(candidate => candidate.type === ChannelType.GuildText && candidate.name === channelName);
  if (!channel) throw new Error(`Managed channel ${channelName} was not found. Run /server-setup confirm:CREATE first.`);

  const messages = await channel.messages.fetch({ limit: 50 });
  const existing = messages.find(message => message.author.id === client.user.id && message.embeds.some(item => item.title === embed.data.title));
  const message = existing
    ? await existing.edit({ embeds: [embed] })
    : await channel.send({ embeds: [embed] });
  return { channel, message, updated: Boolean(existing) };
}

function makeFeedbackPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x1ABC9C)
    .setTitle("💬 Share your feedback")
    .setDescription("What do you like? What could we improve? Click the button, choose a star rating, and tell us what you think.")
    .setFooter({ text: "Your name and rating will be shared with your feedback." });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ghost_feedback_open")
      .setLabel("Submit feedback")
      .setStyle(ButtonStyle.Success)
      .setEmoji("⭐")
  );
  return { embeds: [embed], components: [row] };
}

function makeFeedbackRatingMenu() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ghost_feedback_rating")
    .setPlaceholder("Choose a star rating")
    .addOptions(
      { label: "1 out of 5 stars", value: "1", emoji: "⭐" },
      { label: "2 out of 5 stars", value: "2", emoji: "⭐" },
      { label: "3 out of 5 stars", value: "3", emoji: "⭐" },
      { label: "4 out of 5 stars", value: "4", emoji: "⭐" },
      { label: "5 out of 5 stars", value: "5", emoji: "⭐" }
    );
  return new ActionRowBuilder().addComponents(menu);
}

function makeFeedbackModal(stars) {
  const modal = new ModalBuilder()
    .setCustomId(`ghost_feedback_form:${stars}`)
    .setTitle("Write your feedback");
  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Title")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(200)
    .setRequired(true);
  const text = new TextInputBuilder()
    .setCustomId("text")
    .setLabel("Your feedback")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1800)
    .setRequired(true);
  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(text)
  );
  return modal;
}

async function publishFeedback(interaction) {
  const match = /^ghost_feedback_form:([1-5])$/.exec(interaction.customId);
  if (!match) return interaction.reply({ content: "This feedback form is invalid. Please open the panel again.", ...EPHEMERAL });

  const destinationId = process.env.FEEDBACK_CHANNEL_ID;
  if (!destinationId) {
    return interaction.reply({ content: "The feedback destination has not been configured yet. Please contact the server team.", ...EPHEMERAL });
  }
  const destination = await interaction.guild.channels.fetch(destinationId).catch(() => null);
  if (!destination?.isTextBased()) {
    return interaction.reply({ content: "The feedback channel is unavailable right now. Please contact the server team.", ...EPHEMERAL });
  }

  const stars = Number(match[1]);
  const title = interaction.fields.getTextInputValue("title").trim();
  const text = interaction.fields.getTextInputValue("text").trim();
  const person = interaction.user;
  const starLine = `${"⭐".repeat(stars)}${"☆".repeat(5 - stars)}  **${stars}/5**`;
  const embed = new EmbedBuilder()
    .setColor(stars >= 4 ? 0x2ECC71 : stars === 3 ? 0xF1C40F : 0xE74C3C)
    .setAuthor({ name: `Feedback from ${person.globalName || person.username}`, iconURL: person.displayAvatarURL({ size: 128 }) })
    .setTitle(title)
    .setDescription(text)
    .addFields({ name: "Rating", value: starLine, inline: true })
    .setTimestamp();

  await destination.send({ embeds: [embed], allowedMentions: { parse: [] } });
  return interaction.reply({ content: "Thanks! Your feedback has been posted.", ...EPHEMERAL });
}

client.once("clientReady", () => {
  console.log(`Main bot online as ${client.user.tag}`);
});

client.on("guildMemberAdd", async member => {
  if (member.user.bot) {
    try {
      await assignJoinRole(member, "BOT_ROLE_ID", "🤖・Bot");
    } catch (error) {
      console.error(`Bot role assignment failed for ${member.user.tag}:`, error);
    }
    return;
  }

  try {
    await assignJoinRole(member, "MEMBER_ROLE_ID", "👤・Member");
  } catch (error) {
    console.error(`Member role assignment failed for ${member.user.tag}:`, error);
  }
  try {
    await sendWelcomeMessage(member);
  } catch (error) {
    console.error(`Welcome message failed for ${member.user.tag}:`, error);
  }
  const now = Date.now();
  const joins = (recentJoins.get(member.guild.id) || []).filter(time => now - time < JOIN_WINDOW_MS);
  joins.push(now);
  recentJoins.set(member.guild.id, joins);
  if (joins.length < RAID_JOIN_THRESHOLD || now - (lastRaidAlert.get(member.guild.id) || 0) < RAID_ALERT_COOLDOWN_MS) return;

  lastRaidAlert.set(member.guild.id, now);
  const logChannelId = process.env.MOD_LOG_CHANNEL_ID;
  if (!logChannelId) {
    console.warn(`Possible join raid in ${member.guild.name}: ${joins.length} joins in ${JOIN_WINDOW_MS / 1000}s. Set MOD_LOG_CHANNEL_ID to receive alerts in Discord.`);
    return;
  }
  const channel = await member.guild.channels.fetch(logChannelId).catch(() => null);
  if (channel?.isTextBased()) {
    await channel.send(`⚠️ **Possible join raid:** ${joins.length} new members joined in 20 seconds. Review your server and AutoMod settings.`).catch(console.error);
  }
});

client.on("guildMemberRemove", async member => {
  if (member.user?.bot) return;
  try {
    await sendLeaveMessage(member);
  } catch (error) {
    console.error(`Leave message failed for ${member.user?.tag || member.id}:`, error);
  }
});

client.on("messageCreate", async message => {
  if (!message.guild) return;
  try {
    await handleHoneypotMessage(message);
  } catch (error) {
    console.error("Honeypot moderation failed:", error);
  }
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "ping") {
        return interaction.reply({ content: `🏓 Pong! Bot latency: ${client.ws.ping} ms`, ...EPHEMERAL });
      }
      if (interaction.commandName === "honeypot") {
        if (!await hasModerationStaffAccess(interaction)) {
          return interaction.reply({ content: "Only Admins and Moderators can post the honeypot warning.", ...EPHEMERAL });
        }
        const channelId = process.env.HONEYPOT_CHANNEL_ID;
        if (!channelId) return interaction.reply({ content: "Set HONEYPOT_CHANNEL_ID in .env first.", ...EPHEMERAL });
        const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
        if (!channel || channel.type !== ChannelType.GuildText || channel.guildId !== interaction.guildId) {
          return interaction.reply({ content: "HONEYPOT_CHANNEL_ID must be the ID of a text channel in this server.", ...EPHEMERAL });
        }
        await deferEphemeralWithRetry(interaction);
        await channel.send({
          content: "🚨 **DO NOT TYPE IN THIS CHANNEL**\n\nThis is a honeypot channel. Sending any message here triggers an automatic **24-hour timeout**, followed by a **kick from the server**. Do not send test messages.",
          allowedMentions: { parse: [] }
        });
        return interaction.editReply({ content: `Honeypot warning posted in ${channel}.` });
      }
      if (["kick", "timeout", "ban", "unban", "untimeout"].includes(interaction.commandName)) return await runModeration(interaction);
      if (interaction.commandName === "ticket-panel") {
        if (!await hasAdminAccess(interaction)) {
          return interaction.reply({ content: "Only server admins can post the ticket panel.", ...EPHEMERAL });
        }
        if (!interaction.channel?.isTextBased()) return interaction.reply({ content: "The ticket panel needs a text channel.", ...EPHEMERAL });
        await interaction.reply({ content: "Ticket panel posted.", ...EPHEMERAL });
        return interaction.channel.send(makeTicketPanel());
      }
      if (interaction.commandName === "server-setup") {
        if (!await hasAdminAccess(interaction)) {
          return interaction.reply({ content: "Only server admins can set up categories and channels.", ...EPHEMERAL });
        }
        if (interaction.options.getString("confirm", true) !== "CREATE") {
          return interaction.reply({ content: "Setup cancelled. Run `/server-setup confirm:CREATE` to create the structure and sync its channel permissions.", ...EPHEMERAL });
        }
        await interaction.deferReply(EPHEMERAL);
        const counts = await setupServerStructure(interaction.guild);
        return interaction.editReply({
          content: `Server structure ready: ${counts.categoriesCreated} categories created, ${counts.categoriesUpdated} updated, ${counts.channelsCreated} channels created, ${counts.channelsSynced} existing channel permission sets synced${counts.conflicts ? `, ${counts.conflicts} name/type conflicts skipped` : ""}.`
        });
      }
      if (interaction.commandName === "check-perms") {
        if (!await hasAdminAccess(interaction)) {
          return interaction.reply({ content: "Only server admins can check or repair permissions.", ...EPHEMERAL });
        }
        const fix = interaction.options.getBoolean("fix", true);
        await interaction.deferReply(EPHEMERAL);
        const report = await checkServerPermissions(interaction.guild, fix);
        const mismatchCount = report.rolesIncorrect + report.categoriesIncorrect + report.channelsIncorrect;
        const nextSteps = [];
        if (!fix && mismatchCount) nextSteps.push("Run `/check-perms fix:true` to repair permission mismatches.");
        if (report.missingCategories || report.missingChannels) nextSteps.push("Run `/server-setup confirm:CREATE` to create missing categories and channels.");
        if (report.missingRoles) nextSteps.push("Create missing roles from the role list in `src/server-builder.js`.");
        return interaction.editReply({
          content: `Permission check ${fix ? "complete" : "(read-only)"}: ${report.rolesChecked} roles checked (${report.rolesIncorrect} mismatches, ${report.rolesFixed} fixed), ${report.categoriesChecked} categories checked (${report.categoriesIncorrect} mismatches, ${report.categoriesFixed} fixed), ${report.channelsChecked} channels checked (${report.channelsIncorrect} mismatches, ${report.channelsFixed} fixed); ${report.missingRoles} roles, ${report.missingCategories} categories, and ${report.missingChannels} channels missing; ${report.conflicts} channel type conflicts; ${report.unfixable} changes could not be applied.${nextSteps.length ? ` ${nextSteps.join(" ")}` : ""}`
        });
      }
      if (interaction.commandName === "selfroles") {
        if (!await hasAdminAccess(interaction)) {
          return interaction.reply({ content: "Only server admins can post the self-role panel.", ...EPHEMERAL });
        }
        if (!interaction.channel?.isTextBased()) return interaction.reply({ content: "The self-role panel needs a text channel.", ...EPHEMERAL });
        await interaction.reply({ content: "Self-role panel posted.", ...EPHEMERAL });
        return interaction.channel.send(makeSelfRolePanel());
      }
      if (interaction.commandName === "announce") return await postModAnnouncement(interaction);
      if (interaction.commandName === "rules") return await postModAnnouncement(interaction, true);
      if (["server-guide", "faq", "server-status"].includes(interaction.commandName)) {
        if (!await hasStaffAccess(interaction)) {
          return interaction.reply({ content: "Only server staff can create or update the guide, FAQ, and status message.", ...EPHEMERAL });
        }
        await interaction.deferReply(EPHEMERAL);
        let channelName;
        let embed;
        if (interaction.commandName === "server-guide") {
          channelName = "🧭・server-guide";
          embed = makeServerGuideEmbed();
        } else if (interaction.commandName === "faq") {
          channelName = "❓・faq";
          embed = makeFAQEmbed();
        } else {
          channelName = "📊・server-status";
          const status = interaction.options.getString("status", true);
          const details = interaction.options.getString("details")?.trim();
          embed = makeServerStatusEmbed(status, details);
        }
        const result = await upsertManagedInfoMessage(interaction.guild, channelName, embed);
        return interaction.editReply({ content: `${result.updated ? "Updated" : "Set up"} the ${interaction.commandName === "server-guide" ? "server guide" : interaction.commandName === "faq" ? "FAQ" : "server status"} in ${result.channel}.` });
      }
      if (interaction.commandName === "feedback") {
        if (!await hasAdminAccess(interaction)) {
          return interaction.reply({ content: "Only server admins can post the feedback panel.", ...EPHEMERAL });
        }
        if (!interaction.channel?.isTextBased()) return interaction.reply({ content: "The feedback panel needs a text channel.", ...EPHEMERAL });
        await interaction.reply({ content: "Feedback panel posted.", ...EPHEMERAL });
        return interaction.channel.send(makeFeedbackPanel());
      }
      if (interaction.commandName === "help") {
        return interaction.reply({ content: "**Commands:** `/ping`, `/kick`, `/timeout`, `/untimeout`, `/ban`, `/unban`, `/purge`, `/lock`, `/unlock`, `/slowmode`, `/honeypot`, `/announce`, `/rules`, `/server-guide`, `/faq`, `/server-status`, `/server-setup`, `/check-perms`, `/serverinfo`, `/userinfo`, `/avatar`, `/ticket-panel`, `/selfroles`, `/feedback`. Guide, FAQ, status, server setup, permission repair, honeypot, and panel commands require staff or admin access. Moderation commands are restricted to Admin and Moderator roles; the bot needs the matching Discord permissions.", ...EPHEMERAL });
      }
      if (interaction.commandName === "serverinfo") {
        const guild = interaction.guild;
        return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x3498DB).setTitle(guild.name).setThumbnail(guild.iconURL({ size: 256 })).addFields(
          { name: "Members", value: `${guild.memberCount}`, inline: true },
          { name: "Channels", value: `${guild.channels.cache.size}`, inline: true },
          { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
          { name: "Server ID", value: guild.id }
        )], ...EPHEMERAL });
      }
      if (interaction.commandName === "userinfo") {
        const user = interaction.options.getUser("user") || interaction.user;
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        const roles = member?.roles.cache.filter(role => role.id !== interaction.guild.id).map(role => role.toString()).slice(0, 15);
        return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865F2).setTitle(`User info: ${user.tag}`).setThumbnail(user.displayAvatarURL({ size: 256 })).addFields(
          { name: "User ID", value: user.id },
          { name: "Account created", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
          { name: "Joined server", value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : "Not in this server", inline: true },
          { name: "Roles", value: roles?.length ? roles.join(" ") : "None" }
        )], ...EPHEMERAL });
      }
      if (interaction.commandName === "avatar") {
        const user = interaction.options.getUser("user") || interaction.user;
        return interaction.reply({ content: user.displayAvatarURL({ size: 1024 }), ...EPHEMERAL });
      }
      if (interaction.commandName === "purge") {
        if (!await hasModerationStaffAccess(interaction)) return interaction.reply({ content: "Only Admins and Moderators can use moderation commands.", ...EPHEMERAL });
        if (!interaction.channel?.bulkDelete) return interaction.reply({ content: "This command only works in a text channel.", ...EPHEMERAL });
        const botMember = await interaction.guild.members.fetchMe();
        if (!botMember.permissionsIn(interaction.channel).has(PermissionFlagsBits.ManageMessages)) return interaction.reply({ content: "I need the Manage Messages permission in this channel.", ...EPHEMERAL });
        const count = interaction.options.getInteger("amount", true);
        const deleted = await interaction.channel.bulkDelete(count, true);
        return interaction.reply({ content: `Deleted ${deleted.size} messages. Discord cannot bulk-delete messages older than 14 days.`, ...EPHEMERAL });
      }
      if (interaction.commandName === "lock" || interaction.commandName === "unlock") {
        if (!await hasModerationStaffAccess(interaction)) return interaction.reply({ content: "Only Admins and Moderators can use moderation commands.", ...EPHEMERAL });
        const botMember = await interaction.guild.members.fetchMe();
        if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) return interaction.reply({ content: "I need the Manage Channels permission to change channel access.", ...EPHEMERAL });
        const everyone = interaction.guild.roles.everyone;
        await interaction.channel.permissionOverwrites.edit(everyone, {
          SendMessages: interaction.commandName === "lock" ? false : null,
          SendMessagesInThreads: interaction.commandName === "lock" ? false : null
        });
        return interaction.reply({ content: interaction.commandName === "lock" ? "🔒 Channel locked." : "🔓 Channel unlocked.", ...EPHEMERAL });
      }
      if (interaction.commandName === "slowmode") {
        if (!await hasModerationStaffAccess(interaction)) return interaction.reply({ content: "Only Admins and Moderators can use moderation commands.", ...EPHEMERAL });
        const botMember = await interaction.guild.members.fetchMe();
        if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) return interaction.reply({ content: "I need the Manage Channels permission to change slowmode.", ...EPHEMERAL });
        if (!interaction.channel?.setRateLimitPerUser) return interaction.reply({ content: "Slowmode only works in a text channel.", ...EPHEMERAL });
        const seconds = interaction.options.getInteger("seconds", true);
        await interaction.channel.setRateLimitPerUser(seconds);
        return interaction.reply({ content: seconds ? `Slowmode set to ${seconds} seconds.` : "Slowmode disabled.", ...EPHEMERAL });
      }
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "ghost_ticket_create") return await createTicket(interaction);

    if (interaction.isButton() && interaction.customId === "ghost_feedback_open") {
      return interaction.reply({
        content: "Choose your star rating first:",
        components: [makeFeedbackRatingMenu()],
        ...EPHEMERAL
      });
    }
    if (interaction.isButton() && interaction.customId.startsWith("ghost_selfrole:")) {
      return await toggleSelfRole(interaction);
    }
    if (interaction.isStringSelectMenu() && interaction.customId === "ghost_feedback_rating") {
      const stars = Number(interaction.values[0]);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
        return interaction.reply({ content: "Choose a rating from 1 to 5 stars.", ...EPHEMERAL });
      }
      return interaction.showModal(makeFeedbackModal(stars));
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith("ghost_feedback_form:")) {
      return await publishFeedback(interaction);
    }

    if (interaction.isButton() && interaction.customId === "ghost_ticket_claim") {
      if (!await isSupport(interaction)) return interaction.reply({ content: "Only the support team can claim tickets.", ...EPHEMERAL });
      const ownerId = ticketOwnerId(interaction.channel);
      if (!ownerId) return interaction.reply({ content: "This ticket is already closed.", ...EPHEMERAL });
      const claimedBy = ticketClaimedBy(interaction.channel);
      if (claimedBy) return interaction.reply({ content: `This ticket has already been claimed by <@${claimedBy}>.`, ...EPHEMERAL });
      await interaction.channel.setTopic(`ghost-ticket-open:${ownerId}:${interaction.channel.topic.split(":")[2]}:${interaction.user.id}`);
      await interaction.message.edit({ components: [makeTicketControls(interaction.user.username)] });
      return interaction.reply({ content: "You claimed this ticket.", ...EPHEMERAL });
    }

    if (interaction.isButton() && interaction.customId === "ghost_ticket_close") return await closeTicket(interaction);
  } catch (error) {
    console.error(error);
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: `An error occurred: ${String(error.message || error).slice(0, 400)}`, ...EPHEMERAL }).catch(() => {});
    } else if (interaction.deferred && !interaction.replied) {
      await interaction.editReply({ content: `An error occurred: ${String(error.message || error).slice(0, 400)}` }).catch(() => {});
    }
  }
});

async function main() {
  if (!process.env.DISCORD_TOKEN) throw new Error("Set DISCORD_TOKEN in your .env file.");
  await client.login(process.env.DISCORD_TOKEN);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");

const commands = [
  new SlashCommandBuilder().setName("ping").setDescription("Shows whether the bot is online"),
  new SlashCommandBuilder().setName("help").setDescription("Shows bot commands"),
  new SlashCommandBuilder().setName("serverinfo").setDescription("Shows information about this server"),
  new SlashCommandBuilder()
    .setName("userinfo").setDescription("Shows information about a member")
    .addUserOption(o => o.setName("user").setDescription("Member; defaults to you")),
  new SlashCommandBuilder()
    .setName("avatar").setDescription("Shows a member’s avatar")
    .addUserOption(o => o.setName("user").setDescription("Member; defaults to you")),
  new SlashCommandBuilder()
    .setName("kick").setDescription("Kicks a member from the server")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption(o => o.setName("user").setDescription("Member to kick").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for the kick")),
  new SlashCommandBuilder()
    .setName("timeout").setDescription("Times out a member")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption(o => o.setName("user").setDescription("Member to timeout").setRequired(true))
    .addIntegerOption(o => o.setName("minutes").setDescription("Duration in minutes (1 to 40320)").setMinValue(1).setMaxValue(40320).setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for the timeout")),
  new SlashCommandBuilder()
    .setName("ban").setDescription("Bans a member from the server")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption(o => o.setName("user").setDescription("Member to ban").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for the ban")),
  new SlashCommandBuilder()
    .setName("unban").setDescription("Removes a server ban using the user's ID (staff only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName("user-id").setDescription("Discord user ID to unban").setMinLength(17).setMaxLength(20).setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for the unban")),
  new SlashCommandBuilder()
    .setName("untimeout").setDescription("Removes a member's active timeout (staff only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption(o => o.setName("user").setDescription("Member to remove the timeout from").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason for removing the timeout")),
  new SlashCommandBuilder()
    .setName("purge").setDescription("Deletes up to 100 recent messages")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName("amount").setDescription("Amount (1 to 100)").setMinValue(1).setMaxValue(100).setRequired(true)),
  new SlashCommandBuilder().setName("lock").setDescription("Locks this channel for @everyone").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName("unlock").setDescription("Unlocks this channel for @everyone").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName("slowmode").setDescription("Sets slowmode for this channel")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName("seconds").setDescription("Seconds (0 to 21600; 0 disables it)").setMinValue(0).setMaxValue(21600).setRequired(true)),
  new SlashCommandBuilder()
    .setName("honeypot").setDescription("Posts the warning in the configured honeypot channel (mods only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName("announce").setDescription("Posts a formatted announcement (admins only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName("title").setDescription("Announcement title").setMaxLength(200).setRequired(true))
    .addStringOption(o => o.setName("message").setDescription("Message; Discord Markdown such as # and **bold** is supported").setMaxLength(1800).setRequired(true))
    .addStringOption(o => o.setName("category").setDescription("Announcement type; Important pings everyone").addChoices(
      { name: "📣 News", value: "news" },
      { name: "🔄 Server update", value: "update" },
      { name: "🎉 Event", value: "event" },
      { name: "🎁 Giveaway", value: "giveaway" },
      { name: "🛠️ Maintenance", value: "maintenance" },
      { name: "🧪 Script release", value: "release" },
      { name: "📡 Device update", value: "device" },
      { name: "🚨 Important", value: "important" },
      { name: "💬 Community", value: "community" },
      { name: "🤝 Partnership", value: "partnership" },
      { name: "📊 Poll", value: "poll" }
    ))
    .addStringOption(o => o.setName("audience").setDescription("Who should be pinged? Required except for Important").addChoices(
      { name: "🌐 General announcements", value: "general" },
      { name: "📡 Flipper Zero", value: "flipper" },
      { name: "📟 M5Stick", value: "m5stick" },
      { name: "🧩 T-Embed", value: "tembed" },
      { name: "🔌 ESP32", value: "esp32" }
    ))
    .addStringOption(o => o.setName("image").setDescription("Optional banner image (HTTP or HTTPS URL)").setMaxLength(500))
    .addStringOption(o => o.setName("footer").setDescription("Optional short footer text").setMaxLength(180))
    .addStringOption(o => o.setName("link-label").setDescription("Label for the optional link button").setMaxLength(80))
    .addStringOption(o => o.setName("link-url").setDescription("URL for the optional link button (HTTP or HTTPS)").setMaxLength(500))
    .addChannelOption(o => o.setName("channel").setDescription("Target channel; defaults to this channel").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  new SlashCommandBuilder()
    .setName("rules").setDescription("Posts the server rules (admins only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addChannelOption(o => o.setName("channel").setDescription("Target channel; defaults to this channel").addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  new SlashCommandBuilder().setName("server-guide").setDescription("Creates or updates the server guide (staff only)"),
  new SlashCommandBuilder().setName("faq").setDescription("Creates or updates the server FAQ (staff only)"),
  new SlashCommandBuilder()
    .setName("server-status").setDescription("Creates or updates the public server status (staff only)")
    .addStringOption(o => o.setName("status").setDescription("Current server status").setRequired(true).addChoices(
      { name: "🟢 Operational", value: "online" },
      { name: "🟡 Maintenance", value: "maintenance" },
      { name: "🟠 Limited service", value: "limited" },
      { name: "🔴 Service disruption", value: "outage" }
    ))
    .addStringOption(o => o.setName("details").setDescription("Optional status update for members").setMaxLength(1500)),
  new SlashCommandBuilder().setName("ticket-panel").setDescription("Posts the support ticket panel (admins only)").setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName("server-setup").setDescription("Creates the server categories and channel structure (admins only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName("confirm").setDescription("Type CREATE to confirm the server structure setup").setRequired(true)),
  new SlashCommandBuilder()
    .setName("check-perms").setDescription("Checks or repairs who can view, talk, and join managed channels (admins only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addBooleanOption(o => o.setName("fix").setDescription("Repair permission mismatches instead of only reporting them").setRequired(true)),
  new SlashCommandBuilder()
    .setName("selfroles").setDescription("Posts the self-role button panel (admins only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName("feedback").setDescription("Posts the feedback panel")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
].map(command => command.toJSON());

(async () => {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) throw new Error("Missing .env settings.");
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log("GHOST MODZZ commands registered.");
})().catch(error => { console.error(error); process.exit(1); });

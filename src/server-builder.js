require("dotenv").config();
const { Client, GatewayIntentBits, PermissionFlagsBits } = require("discord.js");

// Emergency role restore. This intentionally manages roles only; it does not rebuild channels.
const ROLE_DEFS = [
  { name: "👑・Owner", color: 0xF1C40F, permissions: [PermissionFlagsBits.Administrator], hoist: true },
  { name: "⚜️・Co-Owner", color: 0x9B59B6, permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog], hoist: true },
  { name: "🤖・Bot", color: 0x3498DB, permissions: [], hoist: true },
  { name: "🔱・Head Admin", color: 0xE74C3C, permissions: [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog], hoist: true },
  { name: "🛡️・Admin", color: 0xE67E22, permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ViewAuditLog], hoist: true },
  { name: "🔨・Moderator", color: 0x2ECC71, permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ModerateMembers], hoist: true },
  { name: "🎧・Support Team", color: 0x1ABC9C, permissions: [], hoist: true },
  { name: "🧪・Trial Moderator", color: 0xF39C12, permissions: [PermissionFlagsBits.ManageMessages], hoist: true },
  { name: "📋・Community Manager", color: 0x8E44AD, permissions: [], hoist: true },
  { name: "📣・Event Team", color: 0xE84393, permissions: [], hoist: true },
  { name: "🎨・Content Creator", color: 0xE91E63, permissions: [], hoist: true },
  { name: "💻・Developer", color: 0x5865F2, permissions: [], hoist: true },
  { name: "🤝・Partner", color: 0x16A085, permissions: [], hoist: false },
  { name: "💎・Premium", color: 0xF39C12, permissions: [], hoist: false },
  { name: "✅・Verified", color: 0x27AE60, permissions: [], hoist: false },
  { name: "👤・Member", color: 0x95A5A6, permissions: [], hoist: false },
  { name: "📡・Flipper Zero", color: 0x00A8E8, permissions: [], hoist: false },
  { name: "📟・M5Stick", color: 0xFF6B35, permissions: [], hoist: false },
  { name: "🧩・T-Embed", color: 0x7D5FFF, permissions: [], hoist: false },
  { name: "🔌・ESP32", color: 0x00B894, permissions: [], hoist: false },
  { name: "💻・Coding", color: 0x2980B9, permissions: [], hoist: false },
  { name: "🐍・Python", color: 0xF1C40F, permissions: [], hoist: false },
  { name: "🌐・Web Dev", color: 0x00CEC9, permissions: [], hoist: false },
  { name: "🎮・Gaming", color: 0x6C5CE7, permissions: [], hoist: false },
  { name: "🔔・Announcements", color: 0x3498DB, permissions: [], hoist: false },
  { name: "📡・Flipper Announcements", color: 0x00A8E8, permissions: [], hoist: false },
  { name: "📟・M5Stick Announcements", color: 0xFF6B35, permissions: [], hoist: false },
  { name: "🧩・T-Embed Announcements", color: 0x7D5FFF, permissions: [], hoist: false },
  { name: "🔌・ESP32 Announcements", color: 0x00B894, permissions: [], hoist: false },
  { name: "🌙・Night Owl", color: 0x34495E, permissions: [], hoist: false }
];

async function main() {
  const { DISCORD_TOKEN, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !GUILD_ID) throw new Error("Set DISCORD_TOKEN and GUILD_ID in .env.");
  if (process.argv[2] !== "RESETROLES") {
    throw new Error("For safety, run: npm run build-server -- RESETROLES");
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  try {
    await client.login(DISCORD_TOKEN);
    const guild = await client.guilds.fetch(GUILD_ID);
    const existingRoles = await guild.roles.fetch();
    let deleted = 0;
    for (const role of existingRoles.values()) {
      if (role.id !== guild.id && role.editable && !role.managed) {
        await role.delete("GHOST MODZZ emergency role restore");
        deleted++;
      }
    }

    for (const def of ROLE_DEFS) {
      await guild.roles.create({
        name: def.name,
        color: def.color,
        permissions: def.permissions,
        hoist: def.hoist,
        mentionable: false,
        reason: "GHOST MODZZ emergency role restore"
      });
    }
    console.log(`Role restore complete: removed ${deleted} roles and created ${ROLE_DEFS.length}. Channels were not changed.`);
  } finally {
    client.destroy();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

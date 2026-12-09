# GHOST MODZZ Discord Bot

This project contains two programs:

- `src/index.js`: the main bot with moderation, tickets, feedback, announcements, and join-raid alerts.
- `src/server-builder.js`: a separate emergency role restore tool. It rebuilds roles only and does not change channels.

## Setup

1. Install Node.js 18.17 or newer and run `npm install`.
2. Copy `.env.example` to `.env` and set `DISCORD_TOKEN`, `CLIENT_ID`, and `GUILD_ID`.
3. Add any optional channel and role IDs you want to use.
4. Invite the bot with the permissions required for the features you enable. Server setup needs **Manage Channels**; automatic role assignment, self-roles, and channel role overwrites need **Manage Roles**. The honeypot needs **Manage Messages**, **Kick Members**, and **Moderate Members** in its channel/server. Turn on the **Server Members Intent** in the Discord Developer Portal, and place the bot's highest role above the Member, Bot, and self-assignable roles.
5. Register slash commands with `npm run deploy`.
6. Start the main bot with `npm start`.

## Commands

- `/ping`, `/help`, `/serverinfo`, `/userinfo`, `/avatar`
- `/kick`, `/timeout`, `/untimeout`, `/ban`, `/unban user-id`
- `/purge amount` — deletes up to 100 recent messages.
- `/lock`, `/unlock`, `/slowmode seconds`
- `/honeypot` — posts the warning in `HONEYPOT_CHANNEL_ID`. Admins and Moderators only.
- `/announce` — posts a formatted text announcement with Markdown, audience selection, and optional banner, footer, link button, and destination channel.
- `/rules channel` — posts the prepared server rules.
- `/server-guide` — creates or updates the guide in `🧭・server-guide` (staff only).
- `/faq` — creates or updates the FAQ in `❓・faq` (staff only).
- `/server-status status details` — creates or updates the public status message in `📊・server-status` (staff only). Status choices are Operational, Maintenance, Limited service, and Service disruption.
- `/server-setup confirm:CREATE` — creates the category/channel structure and applies its permissions. Admin access required.
- `/check-perms fix:false` — audits permissions without changing anything. Use `fix:true` to repair mismatches for the bot's managed roles, categories, and channels. Admin access required.
- `/ticket-panel` — posts the support ticket panel in the current text channel.
- `/selfroles` — admins post buttons members can use to add or remove announcement and interest roles.
- `/feedback` — staff posts a feedback panel in the current channel. Members choose a star rating and submit a title and text; their name and rating are included in the published feedback.

When a human joins, the bot assigns the Member role and posts a welcome message. When a human leaves, it posts their name and the updated member count in the same channel. Bot accounts get the Bot role and are omitted from join and leave messages.

Kick, timeout, untimeout, ban, unban, purge, lock, unlock, and slowmode are restricted to the server owner, Administrator permission, or the configured Owner, Co-Owner, Head Admin, Admin, Moderator, or Trial Moderator roles. `/unban` takes the user's Discord ID; `/untimeout` takes a current server member. The bot itself needs the matching Discord permissions (Kick Members, Ban Members, Moderate Members, Manage Messages, and/or Manage Channels). The bot blocks kick, timeout, and ban actions against the server owner and members with equal or higher roles. The bot's highest role must be above the members it needs to moderate.

Announcement, rules, feedback-panel, ticket-panel, self-role-panel, server-setup, and check-perms commands require the Discord Administrator permission or one of the configured Admin, Head Admin, Co-Owner, or Owner roles. The server-guide, faq, and server-status commands are restricted to admin and configured staff roles. All moderation commands are limited to Admin and Moderator staff roles.

Staff can run `/server-guide` and `/faq` again to update the existing bot post in the managed channel. `/server-status` edits the existing status post when one is present, or creates it the first time. Choose the status and optionally add staff notes; the status is visible to members but only staff can change it.

`/server-setup confirm:CREATE` creates missing categories and channels and applies the configured access rules. Members can write in the COMMUNITY category, including community downloads and chat. In all other public categories, members can view and read, while only staff roles and bots can write. Everyone can view, join, and speak in every managed voice channel, including the Staff and Management voice channels; those categories' text channels remain private. Setup replaces custom permission overwrites on managed categories and channels, and does not delete channels.

`/check-perms fix:false` audits who can view, send messages, create threads, and join voice channels in the bot-managed categories and channels. `/check-perms fix:true` repairs mismatches to the configured access rules: members can write in COMMUNITY, staff roles can write in other public categories, and everyone can join managed voice channels. Fixing replaces custom permission overwrites on managed items. It reports missing roles and channels; run `/server-setup confirm:CREATE` for missing categories/channels, and restore missing roles using `src/server-builder.js` as the role reference.

## Tickets and feedback

The ticket panel lets members choose Support, Script issue, or Other. Each choice creates a private channel for the member and the support team. Support can claim tickets. Only members with the Support role can close a ticket; closing deletes its channel. If `TICKET_LOG_CHANNEL_ID` is set, the bot saves a transcript there first. Otherwise, it attaches the transcript to the support member's private confirmation.

Staff can post the feedback panel with `/feedback`. Members click **Submit feedback**, choose 1–5 stars, and enter a title and text. The bot posts a feedback card showing the member's Discord name and rating in `FEEDBACK_CHANNEL_ID`.

## Optional environment variables

- `SUPPORT_ROLE_ID` — support role ID. If unset, the bot looks for `🎧・Support Team`.
- `WELCOME_CHANNEL_ID` — welcome channel for human members. If unset, the bot looks for `👋・welcome`.
- `MEMBER_ROLE_ID` — role assigned to human members. If unset, the bot looks for `👤・Member`.
- `BOT_ROLE_ID` — role assigned to bot accounts. If unset, the bot looks for `🤖・Bot`.
- `TICKET_CATEGORY_ID` — category for new ticket channels.
- `TICKET_LOG_CHANNEL_ID` — destination for ticket transcripts.
- `FEEDBACK_CHANNEL_ID` — destination for feedback submissions.
- `MOD_LOG_CHANNEL_ID` — destination for alerts after at least 8 joins within 20 seconds.
- `HONEYPOT_CHANNEL_ID` — ID of the honeypot text channel. Messages posted there are deleted, then the member receives a 24-hour timeout attempt followed by a kick attempt. Keep the channel inaccessible to ordinary members; honeypot actions are also sent to `MOD_LOG_CHANNEL_ID` when configured.
- `ANNOUNCEMENT_ROLE_GENERAL_ID`, `ANNOUNCEMENT_ROLE_FLIPPER_ID`, `ANNOUNCEMENT_ROLE_M5STICK_ID`, `ANNOUNCEMENT_ROLE_TEMBED_ID`, `ANNOUNCEMENT_ROLE_ESP32_ID` — role IDs used by `/announce` audience selection. Enter the ID only, not a role mention such as `<@&...>`.

For role mentions and `@everyone` to work, the bot needs the **Mention @everyone, @here, and All Roles** permission in the announcement channel.

## Emergency role restore

Run `npm run build-server -- RESETROLES` from the project directory. It deletes manageable, non-managed roles below the bot's highest role, then recreates the roles defined in `src/server-builder.js`. Existing member role assignments and role-based channel permissions are lost. `@everyone`, managed roles, and roles above the bot remain. The builder does not create channels.
# Ghost-Modzz-bot
# Ghost-Modzz-bot

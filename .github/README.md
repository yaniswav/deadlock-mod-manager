# Deadlock Mod Manager, Squads build

**Squads: wear your friends' skins in your own game.** This is a custom build of [Deadlock Mod Manager](https://github.com/deadlock-mod-manager/deadlock-mod-manager) with one added feature. You and your friends join a squad on a small sync server. Each member can share the hero skins they have on, and the app can put those skins on in your game too, so you see your friends the way they see themselves. Everything else is the regular Deadlock Mod Manager.

![The Squads page with a squad of four members](../docs/squads/squads-overview.png)

> All screenshots use fictional sample data: a local test server (`localhost:3011`), the squads "Friday crew" and "Weekend ranked", and the members Leo, Kai, Mara and Noor are made up. The skins are public catalog mods. The Advanced and status bar screenshots show the previous layout, with the earlier sample data (`sync.example.com`, "Friday night").

## What it does

- Create a squad, or join a friend's squad with an invite link or code.
- See each member's shared skins, hero by hero, and the heroes they main.
- Pick your main heroes in a game-style roster and give them a tier. Your squads get those heroes' skins, and when two friends main the same hero, the higher tier wears it first.
- See who is online, who is in game, and, when the game reports it, who is in a match and on which hero.
- Choose how friends' skins are received: ask first, put them on automatically, or never. Set a default and override it for any friend.
- Get an Install / Ignore prompt when a friend shares a new skin.
- Check the squad status from the status bar: server, squads, online friends, the last sync and the latest skin change.
- Host the sync server yourself. It is a single container with one SQLite file.

## Screenshots

| | |
| --- | --- |
| ![Get started](../docs/squads/get-started.png) | ![Invite link](../docs/squads/invite-link.png) |
| **Get started.** Three steps: connect to a server, create or join a squad, invite friends. The Share my skins switch sits in the page bar. | **Invite link.** The squad owner sends a link that expires. Anyone who has it can join, so keep it private. |
| ![First-use questions](../docs/squads/first-use.png) | ![Friend skin proposal](../docs/squads/skin-proposal.png) |
| **First use.** Two questions, nothing preselected. Until you answer, nothing of yours is shared and the app asks before putting a friend's skin on. | **Proposal.** In Ask mode, a new skin from a friend shows up as a notification and in their row, with Install and Ignore. When it would replace one of your own skins, it says so. |
| ![Member states](../docs/squads/member-states.png) | ![Status bar tooltip](../docs/squads/status-bar.png) |
| **Members.** In a match (with the hero), in the hideout, in game, or offline, with each member's main heroes and shared skins. | **Status bar.** The squad status at a glance, from any page. |
| ![Advanced settings](../docs/squads/advanced-privacy.png) | ![Main heroes roster](../docs/squads/main-heroes.png) |
| **Advanced.** The server, how friends' skins are received, NSFW skins from squads (blocked by default), and exactly what the server knows about you. | **Main heroes.** Pick up to 12 heroes. One chevron marks Priority, two mark Top priority. |

## How it works

1. **Connect.** Open an invite link from a friend, or enter the address of a sync server (yours or a friend's), then sign in with Steam.
2. **Join a squad.** Create one and send the invite link, or join a friend's with their link or code.
3. **Answer two questions once.** Share your skins with your squads or keep them to yourself. When a friend's skin is available, ask each time or put it on automatically.
4. **Skins are exchanged as catalog references.** Each member's app publishes which catalog mods are active for each hero. Your app downloads the same mods from the catalog, like any other install.
5. **Skins go on between games.** The app applies changes before launch or after the game closes, never while it runs. With "Only from friends who are online" on (the default), a friend's skin stays on only while their app is open. When they go offline, your own skin comes back the next time you launch the game.

## Install over your existing Deadlock Mod Manager

1. Close Deadlock Mod Manager.
2. Download the `-setup.exe` installer from the [Releases page of this fork](https://github.com/yaniswav/deadlock-mod-manager/releases).
3. Run it. It upgrades the installed app in place, and your mods, profiles and settings are kept.
4. Windows SmartScreen may warn you, because the installer is not Authenticode-signed. Click **More info**, then **Run anyway**.

After that, the app updates itself from this fork's releases rather than the official channel. Each release is based on an official version, with Squads added.

## Privacy and safety

- **Opt-in.** Squads do nothing until you connect to a server and join a squad. Sharing your skins is off until you turn it on, and you can turn it off for all squads (the switch in the page bar) or for one.
- **NSFW blocked by default.** Skins that are NSFW or not rated are blocked unless you allow them in Squads and also show NSFW content in the app settings.
- **Your skins come first.** In automatic mode, a friend's skin never replaces a skin you put on yourself. It goes on only for heroes where you have no skin of your own. Replacing your own skin needs your choice in Ask mode, and the prompt says so.
- **Nothing changes while the game runs.** Skin changes wait until the game closes or until the next launch.
- **The server never sees mod files.** It stores catalog mod ids and file names only. The Advanced panel lists what it knows: your Steam ID, your name in squads, your active skins while you share them, when your app last talked to it, and your squads and their members.
- **You can hide what you play.** Turn off "Show friends when I'm playing" and you appear only as online.

## Host your own server

The sync server is a single Docker container with one SQLite file, and it uses Steam sign-in. You need a domain and HTTPS. Access modes let you limit sign-in or squad creation to listed Steam accounts. See the [sync server hosting guide](../apps/sync-server/README.md).

## Status

This is a prototype. It has not been tested with many players or many squads yet. Windows is the only platform with release builds. Expect rough edges, and do not report problems with Squads to the official project.

## This is a fork

This is not the official Deadlock Mod Manager release, and its maintainers do not support it. The official project is at [deadlock-mod-manager/deadlock-mod-manager](https://github.com/deadlock-mod-manager/deadlock-mod-manager). The upstream README is unchanged in [README.md](../README.md).

**AI assistance.** This feature was built with Claude Code (Anthropic) and reviewed by the maintainer of this fork.

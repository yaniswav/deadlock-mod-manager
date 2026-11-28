# Deadlock Mod Manager, Squads build

**See your friends' skins in your game, and let them see yours.**

[![Latest release](https://img.shields.io/github/v/release/yaniswav/deadlock-mod-manager?label=latest%20release)](https://github.com/yaniswav/deadlock-mod-manager/releases/latest)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)](../LICENSE.md)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-lightgrey)

This is an unofficial fork of [Deadlock Mod Manager](https://github.com/deadlock-mod-manager/deadlock-mod-manager), used by a small group of friends. It adds one opt-in feature, **Squads**. Everything else is the regular Deadlock Mod Manager. It is not endorsed by the Deadlock Mod Manager project or by Valve.

![The Squads page: a squad of four, one friend in a match, one in the hideout, one offline](../docs/squads/squads-overview.png)

> The screenshots use made-up sample data: a local test server (`localhost:3011`), the squad "Friday crew" and the members Leo, Kai, Mara and Noor. The skins are public catalog mods.

## What you get

### Your friends' skins, in your game

When a friend shares the Haze skin they play with, your app can download that same skin from the mod catalog. You can have it ask you first (Install or Ignore) or put it on automatically. Each proposal tells you when it would replace a skin you already use.

![A friend's skins offered in Ask mode, with Install and Ignore](../docs/squads/skin-proposal.png)

### A main heroes roster, like the game's own

Pick up to 12 heroes in a roster that looks like Deadlock's hero select screen, and mark them Priority or Top priority. Your squads get those heroes' skins. When two friends main the same hero, the higher priority wears it first.

![The main heroes roster with Top priority and Priority badges](../docs/squads/main-heroes.png)

Squad members show their mains next to their names. Gold chevrons mean Top priority and teal chevrons mean Priority.

![Member names with their main heroes and priority badges](../docs/squads/hero-badges.png)

### Who is online, in a match or in the hideout

The page bar and each member row show who is online, who is in the hideout, and who is in a match and on which hero. You can hide your own activity and appear only as online.

![Member rows: online, in a match as Haze, in the hideout, offline](../docs/squads/member-states.png)

### A clear prompt when skins are missing at launch

If you launch the game while friends' skins are not on your PC yet, the app tells you what is missing and how big it is. You can download them and launch, launch without them, or cancel.

![The "Friends' skins are missing" dialog with sizes and three choices](../docs/squads/missing-skins.png)

When a friend's skin has several files and they did not share which one they use, the app does not guess. It shows the skin in their row with a link to pick the file yourself.

![A friend's skin that needs a file choice, with Open](../docs/squads/file-choice.png)

### Invite links and squads you control

Create a squad and send its invite link. The link expires, and a squad can last until you delete it or for a few hours. Owners can remove members, and anyone can leave at any time.

![The invite dialog with a one-line link](../docs/squads/invite-link.png)

### Privacy and safety built in

- **Opt-in.** Nothing happens until you sign in to a server and join a squad. Your skins are shared only after you say yes.
- **NSFW blocked by default.** Skins that are NSFW or not rated are blocked unless you allow them for squads and also show NSFW content in the app settings.
- **Nothing changes while the game runs.** Skin changes wait until the game closes or until your next launch.
- **Your skin comes first.** In automatic mode, a friend's skin never replaces a skin you put on yourself. Replacing one needs your choice in Ask mode.

![First use: two questions, nothing preselected](../docs/squads/first-use.png)

## How it works

```mermaid
flowchart LR
  A[Your Mod Manager] <-- "skin ids, mains, online status" --> S[(Small sync server)]
  S <-- "skin ids, mains, online status" --> B[Friends' Mod Managers]
  C[Mod catalog] -- "mod files" --> A
  C -- "mod files" --> B
```

Each app tells the sync server which catalog skins are active for each hero. Your app then downloads the same skins from the mod catalog, like any other install. The server never stores or sends mod files.

## Install

1. Close Deadlock Mod Manager if it is running.
2. Download the latest `-setup.exe` installer from the [Releases page](https://github.com/yaniswav/deadlock-mod-manager/releases/latest).
3. Run it. It installs over your existing Deadlock Mod Manager and keeps your mods, profiles and settings.
4. Windows SmartScreen may warn you, because the installer is not code-signed. Click **More info**, then **Run anyway**.

After that, the app updates itself from this fork's releases. Each release is based on an official version, with Squads added.

**Going back to the official release:** download the official installer from the [official Releases page](https://github.com/deadlock-mod-manager/deadlock-mod-manager/releases) and run it over this build (installing this build over the official one is tested; this direction should work the same way). Before you do, click **Use another server** under Advanced on the Squads page, so your shared skins are cleared from the server.

## Get started in 3 steps

1. **Open Squads** in the sidebar.
2. **Sign in with Steam.** Open an invite link from a friend, or enter the server address your squad uses.
3. **Create or join a squad.** Create one and send the invite link, or join with a friend's link or code.

![The Get started guide on the Squads page](../docs/squads/get-started.png)

## Settings you control

All of these live under **Advanced** on the Squads page.

| Setting | Default |
| --- | --- |
| Share my skins with my squads (all squads, or one squad) | Off until you answer the first-use question |
| When a friend's skin is available | Ask me, until you choose. Can be set per friend: ask, wear automatically, or do not use their skins |
| Only from friends who are online | On |
| Allow NSFW skins from squads | Off |
| Download friends' skins in the background | On. Skins your friends share are downloaded as soon as they appear, so Install is instant. Nothing is put on until you say so, or automatically if you chose that. Turn it off on a metered connection |
| When friends' skins are missing at launch | Download them (with a progress bar and a Launch without them button). Existing installs keep the choice they already made |
| Show friends when I'm playing | On |
| Your main heroes | None: your squads get all your active skins until you pick some |
| Your name in squads | Your Steam profile name |

![The Advanced area: Sharing, Receiving, Account and server](../docs/squads/settings.png)

## What the server knows

The Account and server section lists it in the app. The server stores:

- your Steam ID and your name in squads,
- your main heroes and their priority,
- the catalog ids and file names of the skins you share, while you share them,
- when your app last talked to it, and whether your game is running (and, if you allow it, whether you are in a match or the hideout, and on which hero),
- the squads you are in and who else is in them.

It never receives mod files. The server for this group is hosted by the fork's author for friends. You enter the server address your squad uses. Self-hosting is possible: the server is a separate open source project, [deadlock-squads-server](https://github.com/yaniswav/deadlock-squads-server), with a deploy guide.

## Self-hosting

You can run your own server for your group: [deadlock-squads-server](https://github.com/yaniswav/deadlock-squads-server) is one small Bun process with one SQLite file, a Docker image and a step-by-step deploy guide. Then enter your server's address in the app instead of ours.

## FAQ

**Is this official?**
No. It is a fork maintained for a small group of friends. It is not endorsed by the Deadlock Mod Manager project or by Valve. Please do not report Squads problems to the official project.

**Is it safe?**
Skins come from the same mod catalog the app always uses, not from the server or from your friends' PCs. NSFW skins are blocked by default, and nothing is changed while the game runs. The installer is not code-signed, which is why SmartScreen warns you.

**Does it work with the official app?**
No. Everyone in a squad needs this build. Friends on the official app simply do not appear.

**What if my friend has no skin for a hero?**
Then nothing changes for that hero. You keep your own skin, or the default one.

**What about NSFW skins?**
They are blocked unless you turn on "Allow NSFW skins from squads" and also show NSFW content in the app settings. Skins without a rating are treated as NSFW.

**What happens while the game runs?**
Nothing changes in your game files. Skins go on or come off before your next launch or after the game closes.

**How do I leave?**
Leave a squad from its card, or turn off sharing for one squad or for all of them. To leave the server entirely, use **Use another server** under Advanced.

**How do I remove my data?**
**Use another server** clears your shared skins, your main heroes and your game status on the server, then signs you out. **Sign out** alone only ends your session. Leaving your squads removes you from them. To have your account record (Steam ID and name) deleted as well, ask the person who runs the server.

## Status and roadmap

**Done:** squads with invite links, sharing and receiving skins (Ask or Auto, per friend), the main heroes roster with priorities, online, hideout and in-match status, background download of friends' skins with a progress bar, the launch step for missing skins, file-choice notices, and automatic updates from this fork.

**Next:**

- Keep my own skin on a hero, whatever friends share.
- A warning for friends' skins outside my roster.
- File choices inside a mod archive.
- A discussion with the official project about integrating Squads.

This is still a young feature, tested by a small group. Windows is the only platform with release builds.

## Credits, license and disclaimers

- Deadlock Mod Manager is made by the [official project](https://github.com/deadlock-mod-manager/deadlock-mod-manager) and its contributors. This fork only adds Squads. The upstream README is unchanged in [README.md](../README.md).
- Licensed under the [GPL-3.0](../LICENSE.md), like the official project.
- Deadlock is a trademark of Valve Corporation. This project is not affiliated with or endorsed by Valve.
- Skins are made by their authors and come from the public mod catalog.

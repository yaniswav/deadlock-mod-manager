# Deadlock Mod Manager, Squads build

**See your friends' skins in your game, and let them see yours.**

> [!IMPORTANT]
> **This test build has ended.** Please use the official Deadlock Mod Manager: [deadlockmods.app](https://deadlockmods.app). Installing it over this build keeps your mods and profiles.
> Squads is being brought into the official app; until it ships there, it is not available. The latest update of this build only shows a notice pointing to the official app.


[![Latest release](https://img.shields.io/github/v/release/yaniswav/deadlock-mod-manager?label=latest%20release)](https://github.com/yaniswav/deadlock-mod-manager/releases/latest)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)](../LICENSE.md)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-lightgrey)

This is an unofficial fork of [Deadlock Mod Manager](https://github.com/deadlock-mod-manager/deadlock-mod-manager), used by a small group of friends. It adds two things: an opt-in feature, **Squads**, and **build helpers** for your matches (a Builds page and live match advice). Everything else is the regular Deadlock Mod Manager. It is not endorsed by the Deadlock Mod Manager project or by Valve.

![The Squads page: a squad of four, one friend in a match, one in the hideout, one offline](../docs/squads/squads-overview.png)

> The screenshots use made-up sample data: a local test server (`localhost:3011`), the squad "Friday crew" and the members Leo, Kai, Mara and Noor. The skins are public catalog mods.

## What you get

### Your friends' skins, in your game

When a friend shares the Haze skin they play with, your app can download that same skin from the mod catalog. You can have it ask you first (Install or Ignore) or put it on automatically. Each proposal tells you when it would replace a skin you already use.

![A friend's skins offered in Ask mode, with Install and Ignore](../docs/squads/skin-proposal.png)

On a hero where you always want your own skin, choose **Always keep mine** on the proposal. Friends' skins then never go on that hero, and you can allow them again under Advanced.

### A main heroes roster, like the game's own

Pick up to 12 heroes in a roster that looks like Deadlock's hero select screen, and mark them Priority or Top priority. Your squads get those heroes' skins. When two friends main the same hero, the higher priority wears it first.

![The main heroes roster with Top priority and Priority badges](../docs/squads/main-heroes.png)

Squad members show their mains next to their names. Gold chevrons mean Top priority and teal chevrons mean Priority.

![Member names with their main heroes and priority badges](../docs/squads/hero-badges.png)

Your squads only get skins for heroes in your roster. If you have a skin on a hero outside it, the Squads page tells you, so you can add that hero to the roster or dismiss the warning.

### Who is online, in a match or in the hideout

The page bar and each member row show who is online, who is in the hideout, and who is in a match and on which hero. You can hide your own activity and appear only as online.

![Member rows: online, in a match as Haze, in the hideout, offline](../docs/squads/member-states.png)

### A clear prompt when skins are missing at launch

If you launch the game while friends' skins are not on your PC yet, the app tells you what is missing and how big it is. You can download them and launch, launch without them, or cancel.

![The "Friends' skins are missing" dialog with sizes and three choices](../docs/squads/missing-skins.png)

When a friend's skin is a download with several files, the app installs the exact file your friend uses, even inside a multi-file archive. If that choice was not shared (for example by a friend on an older build), the app does not guess and does not install every variant. It shows the skin in their row with a link to pick the file yourself.

![A friend's skin that needs a file choice, with Open](../docs/squads/file-choice.png)

### Squad picks

Any member can suggest a catalog mod to the squad, a skin or a gameplay mod, with an optional note. Use **Suggest to squad** on a mod page or from the right-click menu in My Mods, or search by name or paste a GameBanana link on the Squads page. Each pick shows its thumbnail, its hero, who suggested it and the note. The member who added a pick, or the squad owner, can edit its note.

Installing a pick is always your own click. NSFW picks are hidden unless you allow NSFW skins from squads. **Used by** shows which members use a pick, counting only members who share their skins in that squad.

### Invite links, Steam friends and squads you control

Create a squad and send its invite link. The link expires, and a squad can last until you delete it or for a few hours. Owners can remove members, and anyone can leave at any time.

![The invite dialog with a one-line link](../docs/squads/invite-link.png)

Owners can also invite Steam friends directly. The app reads your friend list from Steam's files on your PC (no Steam API key), or you can paste a SteamID64 or a profile link. The invited player sees the invitation on their Squads page and joins or declines. An invitation from someone who is not in your Steam friends shows their SteamID and a warning, and if you accept it, skins from that squad always wait for your OK.

The invite list shows your friends' Steam avatars, loaded from Steam's image servers. On a server limited to an allow-list, invited friends must be on that list to sign in. Steam friends who use Squads get a badge, unless they turned off **Let my Steam friends see that I use Squads**.

### Change skins while the game runs (experimental, off by default)

Normally a skin change waits until you close the game. With **Show friends' new skins without restarting the game (experimental)** on (under Advanced), the app puts new skins into a temporary copy of the map files Deadlock reads when a match starts and when you go back to the hideout. They then show from your next match, without restarting the game.

- **Wardrobe.** Press Ctrl+Shift+W (or Change skin) to pick your own skins mid-session in a pop-up. Each card says when the pick shows, and why a skin can't be picked (for example a skin with several versions asks you to choose one first).
- **Friends.** A friend who changes skin while you play is downloaded in the background and shows from your next match.
- **Icon HUD.** While the option is on, the app adds a small "Squads icon HUD" mod at launch so the top bar and kill feed portraits follow the pick too. It is checked against the game's HUD on every launch from the app and taken out after the game closes, so a game update never runs an outdated HUD. You can turn it off on its own.
- **What still waits for a restart:** the loading screen and the large Select Hero art keep your launch skin when that skin ships its own hero scene.
- **Matchmaking pause (on by default).** When you press PLAY, or a match you did not start privately is created, the copies are removed before the map loads. They come back in the hideout. Skin changes therefore only work in private lobbies you host and in bot matches you start; as a party member the option stays off until you leave the party.
- It was only tried in private matches and bot matches. Valve can check game files remotely, so a penalty from the game can't be ruled out. Use it at your own risk.
- The app never touches a file the game has open, never changes the game's own files, and never deletes or overwrites a file it did not create. The copies are removed when the game closes, before every launch, when the app exits, when you turn the option off, when you switch profile or sign out, and when the app starts. Windows only.

### Privacy and safety built in

- **Opt-in.** Nothing happens until you sign in to a server and join a squad. Your skins are shared only after you say yes.
- **NSFW blocked by default.** Skins that are NSFW or not rated are blocked unless you allow them for squads and also show NSFW content in the app settings.
- **Nothing changes while the game runs.** Skin changes and background downloads wait until the game closes or until your next launch. The only exception is the experimental option above, which is off unless you turn it on.
- **Your skin comes first.** In automatic mode, a friend's skin never replaces a skin you put on yourself. Replacing one needs your choice in Ask mode.

![First use: two questions, nothing preselected](../docs/squads/first-use.png)

## Build helpers

These live on the Stats pages and use public match data from [deadlock-api.com](https://deadlock-api.com) (last 30 days, filtered by rank range). They show what players buy, not proof of what wins.

- **Builds page.** Pick your hero and up to six enemy heroes. You get the key items players buy more often against that team, and the most played community build that holds them, with its build ID: in game, open the shop, choose Browse Builds and paste the ID.
- **Live tab.** When a match starts, the app can open its Live tab on its own (switch **Open Live when a match starts**). It shows the advised build for your hero against the enemies seen so far, before and during the match. It needs the live bridge, which the Live tab offers to install.
- **Advised vs bought.** In a match's details, compare the advised key items with what you actually bought.

The game has no way for an app to set your build, so the app hands you a build ID instead. Nothing is written to your account.

## How it works

```mermaid
flowchart LR
  A[Your Mod Manager] <-- "skin ids, mains, picks, online status" --> S[(Small sync server)]
  S <-- "skin ids, mains, picks, online status" --> B[Friends' Mod Managers]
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
| Heroes where you keep your own skin | None. Add a hero with **Always keep mine** on a proposal, remove it with **Allow friends' skins** |
| Show friends' new skins without restarting the game (experimental) | Off. Asks you to confirm a risk warning when you turn it on |
| Download friends' skins in the background | On. Skins your friends share are downloaded as soon as they appear, except while the game is running (a download already under way pauses until the game closes, unless the experimental next-match option is on), so Install is instant. Nothing is put on until you say so, or automatically if you chose that. Turn it off on a metered connection |
| When friends' skins are missing at launch | Download them (with a progress bar and a Launch without them button). Existing installs keep the choice they already made |
| Show friends when I'm playing | On |
| Let my Steam friends see that I use Squads | On |
| Your main heroes | None: your squads get all your active skins until you pick some |
| Your name in squads | Your Steam profile name |

![The Advanced area: Sharing, Receiving, Account and server](../docs/squads/settings.png)

## What the server knows

The Account and server section lists it in the app. The server stores:

- your Steam ID and your name in squads,
- your main heroes and their priority,
- the catalog ids and file names of the skins you share, while you share them,
- when your app last talked to it, and whether your game is running (and, if you allow it, whether you are in a match or the hideout, and on which hero),
- the squads you are in and who else is in them,
- the picks in your squads and their notes, and which picks you use (only while you share your skins in that squad),
- whether Steam friends may see that you use Squads,
- the SteamIDs of players invited to a squad, even if they never sign up.

To show the Squads badge, your app sends your Steam friends' IDs to the server, which answers with those who are registered and left **Let my Steam friends see that I use Squads** on. So while that option is on, any signed-in user who knows your SteamID can learn that you use this server. Turn it off and you are not listed.

**Report a bug** (Squads tab, only on servers that turn it on) sends what you type plus a short Squads status and the app's Squads log lines, with Steam IDs, tokens, invite codes, server addresses and your user name in file paths removed. You see the exact text before sending. The server forwards it to its operator and does not store it.

It never receives mod files. The server for this group is hosted by the fork's author for friends. You enter the server address your squad uses. Self-hosting is possible: the server is a separate open source project, [deadlock-squads-server](https://github.com/yaniswav/deadlock-squads-server), with a deploy guide.

## Self-hosting

You can run your own server for your group: [deadlock-squads-server](https://github.com/yaniswav/deadlock-squads-server) is one small Bun process with one SQLite file, a Docker image and a step-by-step deploy guide. Then enter your server's address in the app instead of ours.

## FAQ

**Is this official?**
No. It is a fork maintained for a small group of friends. It is not endorsed by the Deadlock Mod Manager project or by Valve. Please do not report Squads problems to the official project: use **Report a bug** in the Squads tab, or Help → Report issue, which opens this fork's issues.

**Is it safe?**
Skins come from the same mod catalog the app always uses, not from the server or from your friends' PCs. NSFW skins are blocked by default, and nothing is changed while the game runs. The installer is not code-signed, which is why SmartScreen warns you.

**Does it work with the official app?**
No. Everyone in a squad needs this build. Friends on the official app simply do not appear.

**What if my friend has no skin for a hero?**
Then nothing changes for that hero. You keep your own skin, or the default one.

**What about NSFW skins?**
They are blocked unless you turn on "Allow NSFW skins from squads" and also show NSFW content in the app settings. Skins without a rating are treated as NSFW.

**Can skins change mid-match?**
Not during a match. Deadlock ignores new mod files until it restarts, and Windows locks the ones it has loaded, so by default skins go on or come off after the game closes or before your next launch. The experimental next-match option (off by default, see above) can show friends' new skins from your next match without a restart.

**Can people see that I use Squads?**
Your Steam friends see a badge if you use Squads, unless you turn off **Let my Steam friends see that I use Squads** under Advanced.

**How do I leave?**
Leave a squad from its card, or turn off sharing for one squad or for all of them. To leave the server entirely, use **Use another server** under Advanced.

**How do I remove my data?**
**Use another server** clears your shared skins, your main heroes and your game status on the server, then signs you out. **Sign out** alone only ends your session. Leaving your squads removes you from them. To have your account record (Steam ID and name) deleted as well, ask the person who runs the server.

## Status and roadmap

**Done:** squads with invite links, sharing and receiving skins (Ask or Auto, per friend), the main heroes roster with priorities, online, hideout and in-match status, background download of friends' skins with a progress bar, the launch step for missing skins, file-choice notices, and automatic updates from this fork. New in sync.11: keeping your own skin per hero, the warning for skins outside your roster, squad picks with notes and Used by, Steam friend invitations, the exact file choice inside multi-file archives, Steam avatars and the Squads badge. New in sync.12: the Builds page, the Live tab that opens when a match starts with the advised build, Advised vs bought in match details, the experimental option to change skins while the game runs (wardrobe, matchmaking pause, icon HUD), and the latest official updates (keyboard shortcuts, stats by season or date range). New in sync.13: **Report a bug** in the Squads tab, a clearer wardrobe label while a pick waits for the hideout or game close, and friends' skin downloads that pause while the game runs. New in sync.14: on a fresh install, friends' skins arrive right away instead of waiting for the mod catalog's first complete sync. New in sync.15: a copy of the game's console log is kept after each session for troubleshooting, and next-match skins no longer swap the game's own hero portraits mid-session (a precaution after a graphics driver crash). sync.17: this test build has ended; the app now only points to the official app.

**Next:**

- Sharing with Steam friends directly, without creating a squad.
- Applying only the skins of friends in your Steam party.
- A discussion with the official project about integrating Squads.

This is still a young feature, tested by a small group. Windows is the only platform with release builds.

## Credits, license and disclaimers

- Deadlock Mod Manager is made by the [official project](https://github.com/deadlock-mod-manager/deadlock-mod-manager) and its contributors. This fork only adds Squads and the build helpers. Build data comes from [deadlock-api.com](https://deadlock-api.com), which is not affiliated with this fork. The upstream README is unchanged in [README.md](../README.md).
- Licensed under the [GPL-3.0](../LICENSE.md), like the official project.
- Deadlock is a trademark of Valve Corporation. This project is not affiliated with or endorsed by Valve.
- Skins are made by their authors and come from the public mod catalog.

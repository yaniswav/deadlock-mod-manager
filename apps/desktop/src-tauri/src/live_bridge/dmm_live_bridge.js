"use strict";

// Deadlock Mod Manager live bridge.
//
// Loaded by citadel_hud_top_bar_team, so one copy runs per team panel of the
// top bar. It reads the values the game already puts on each player's top-bar
// panel (the ones the scoreboard shows) and prints them to the console. With
// -condebug the console goes to console.log, which the mod manager reads.
//
// Only scoreboard values are read: name, hero, souls, level, K/D/A and
// objective damage. Nothing here touches positions, cooldowns or anything the
// HUD does not already show.
//
// Panorama cannot read a dialog variable directly, but $.Localize resolves one
// against a panel and its parents, which is how a label bound to {i:kills}
// gets its text.

(function () {
  var TAG = "[DMM-LIVE]";
  var ROSTER_TAG = "[DMM-LIVE-ROSTER]";
  var VERSION = 2;
  var TICK_SECONDS = 2;
  // Unchanged boards are repeated this often so the app can tell a quiet match
  // from a bridge that stopped.
  var HEARTBEAT_SECONDS = 20;

  var root = $.GetContextPanel();
  var lastLine = "";
  var lastEmit = 0;
  var elapsed = 0;

  var resolve = function (token, panel) {
    try {
      var text = $.Localize(token, panel);
      if (typeof text !== "string" || text === "" || text.indexOf("{") !== -1) {
        return null;
      }
      return text;
    } catch (error) {
      return null;
    }
  };

  var resolveInt = function (tokens, panel) {
    for (var i = 0; i < tokens.length; i++) {
      var text = resolve(tokens[i], panel);
      if (text === null) continue;
      var value = parseInt(text.replace(/[^0-9-]/g, ""), 10);
      if (!isNaN(value)) return value;
    }
    return null;
  };

  // The top bar styles parts of some values, e.g. souls read as
  // `2.0<span class="demote">k</span>`.
  var stripTags = function (text) {
    return text === null ? null : text.replace(/<[^>]*>/g, "");
  };

  // The clock's dialog variable lives on a panel the team panel cannot see up
  // its parent chain, so it is read from the top bar's own clock label.
  var clockLabel = null;
  var readClock = function () {
    var direct = resolve("{s:game_clock}", root);
    if (direct !== null) return direct;
    if (!clockLabel || (clockLabel.IsValid && !clockLabel.IsValid())) {
      clockLabel = null;
      var top = root;
      while (top && top.paneltype !== "CitadelHudTopBar" && top.GetParent) {
        top = top.GetParent();
      }
      if (top && top.FindChildTraverse) {
        clockLabel = top.FindChildTraverse("GameTime");
      }
    }
    if (!clockLabel) return null;
    var resolved = resolve("{s:game_clock}", clockLabel);
    if (resolved !== null) return resolved;
    var text = typeof clockLabel.text === "string" ? clockLabel.text : "";
    return text !== "" && text.indexOf("{") === -1 ? stripTags(text) : null;
  };

  var hasClass = function (panel, name) {
    try {
      return !!(panel.BHasClass && panel.BHasClass(name));
    } catch (error) {
      return false;
    }
  };

  var childrenOf = function (panel) {
    try {
      return panel.Children ? panel.Children() : [];
    } catch (error) {
      return [];
    }
  };

  // The panels that carry a player's dialog variables. Lookups walk up to the
  // parents, so every label inside a player panel resolves too: stopping at the
  // first panel that resolves keeps each player once.
  var findPlayerPanels = function (panel, found, depth) {
    if (depth > 12) return;
    var children = childrenOf(panel);
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (resolve("{s:player_name}", child) !== null) {
        found.push(child);
      } else {
        findPlayerPanels(child, found, depth + 1);
      }
    }
  };

  var readPlayer = function (panel) {
    return {
      n: resolve("{s:player_name}", panel),
      hid: resolveInt(["{i:hero_id}", "{d:hero_id}"], panel),
      hn: resolve("{s:hero_name}", panel),
      s: resolve("{s:gold}", panel),
      l: resolveInt(["{i:player_level}"], panel),
      k: resolveInt(["{i:kills}"], panel),
      d: resolveInt(["{i:deaths}"], panel),
      a: resolveInt(["{i:assists}"], panel),
      o: resolveInt(["{i:objective_damage}"], panel),
      me: hasClass(panel, "LocalPlayer"),
      dead: hasClass(panel, "Dead"),
    };
  };

  // The kill-streak panel counts each kill at once; the top bar's kills lag.
  var streakPanel = null;
  var streakLookups = 0;
  var readStreak = function () {
    if (!streakPanel || (streakPanel.IsValid && !streakPanel.IsValid())) {
      streakPanel = null;
      // The lookup walks the whole HUD, so a missing panel is retried slowly.
      if (streakLookups++ % 5 !== 0) return null;
      var top = hudRoot();
      streakPanel = top.FindChildTraverse
        ? top.FindChildTraverse("KillStreakText")
        : null;
      if (!streakPanel) return null;
    }
    return resolveInt(["{i:kill_streak}"], streakPanel);
  };

  var side = function () {
    if (root.id === "TeamFriendly") return "friendly";
    if (root.id === "TeamEnemy") return "enemy";
    return root.id || "unknown";
  };

  var hudRoot = function () {
    var panel = root;
    while (panel && panel.GetParent && panel.GetParent())
      panel = panel.GetParent();
    return panel;
  };

  var textOf = function (panel) {
    if (!panel) return null;
    if (
      typeof panel.text === "string" &&
      panel.text !== "" &&
      panel.text.indexOf("{") === -1
    ) {
      return panel.text;
    }
    var children = childrenOf(panel);
    for (var i = 0; i < children.length; i++) {
      var text = textOf(children[i]);
      if (text !== null) return text;
    }
    return null;
  };

  // The account behind an avatar, as a SteamID64 or a 32-bit account id.
  // Which property the game's avatar panel exposes it under is not documented,
  // so the likely ones are tried in turn.
  var ID_KEYS = ["steamid", "accountid", "steamId", "accountId", "xuid"];
  var avatarId = function (avatar) {
    for (var i = 0; i < ID_KEYS.length; i++) {
      try {
        var value = avatar[ID_KEYS[i]];
        if (
          value !== undefined &&
          value !== null &&
          value !== "" &&
          value !== 0
        ) {
          return String(value);
        }
      } catch (error) {}
      try {
        var attribute = avatar.GetAttributeString
          ? avatar.GetAttributeString(ID_KEYS[i], "")
          : "";
        if (attribute) return attribute;
      } catch (error) {}
    }
    return null;
  };

  // The pre-match versus screen lists every player with their avatar, which is
  // the one place the HUD ties a name to an account.
  var lastRoster = "";
  var readRoster = function () {
    var top = hudRoot();
    if (!top || !top.FindChildTraverse) return;
    var teams = [];
    var lists = ["Team1Players", "Team2Players"];
    for (var t = 0; t < lists.length; t++) {
      var list = top.FindChildTraverse(lists[t]);
      if (!list) continue;
      var players = [];
      var entries = childrenOf(list);
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var avatar = entry.FindChildTraverse
          ? entry.FindChildTraverse("AvatarImage")
          : null;
        var name = entry.FindChildTraverse
          ? entry.FindChildTraverse("UserName")
          : null;
        players.push({ n: textOf(name), id: avatar ? avatarId(avatar) : null });
      }
      teams.push({ players: players });
    }
    if (teams.length === 0) return;
    var line = JSON.stringify({ v: VERSION, teams: teams });
    if (line !== lastRoster) {
      $.Msg(ROSTER_TAG + " " + line);
      lastRoster = line;
    }
  };

  // Probe, temporary: finds which HUD panel carries kills and assists as they
  // happen. It only reads what the HUD shows and prints at most PROBE_LIMIT
  // lines a match.
  var PROBE_TAG = "[DMM-LIVE-PROBE]";
  var PROBE_LIMIT = 300;
  // The kill feed and kill announcements; the death-penalty gold panels flip
  // every tick and would use up the line budget.
  // The kill-streak panels redraw every tick; their numbers are read on their own below.
  var PROBE_PATTERN = /feed|obit|killer|victim|hype/i;
  var STAT_TOKENS = ["{i:kills}", "{i:assists}", "{i:kill_streak}"];
  var lastStats = "";
  var statLines = 0;
  var probeStreak = null;
  var PROBE_TOKENS = [
    "{s:killer_name}",
    "{s:victim_name}",
    "{s:attacker_name}",
    "{s:assister_name}",
    "{i:killer_hero_id}",
    "{i:victim_hero_id}",
    "{d:killer_hero_id}",
    "{d:victim_hero_id}",
    "{i:kills}",
    "{i:assists}",
    "{i:kill_streak}",
    "{s:hero_name}",
    "{s:hero}",
    "{s:hero_codename}",
    "{i:hero_id}",
    "{s:killer}",
    "{s:victim}",
  ];
  var probeLines = 0;
  var probeCounts = {};
  var probeListed = false;
  var probeFound = [];
  var probeTicks = 0;
  var probeClock = -1;
  var probeHeroShown = false;

  // A new match starts the probe over, so each match gets its own lines.
  var probeNewMatch = function () {
    var text = readClock();
    var parts = text ? text.split(":") : [];
    var seconds =
      parts.length === 2
        ? parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10)
        : -1;
    if (seconds >= 0 && probeClock >= 0 && seconds + 60 < probeClock) {
      probeLines = 0;
      probeCounts = {};
      probeListed = false;
      probeHeroShown = false;
      probeTicks = 0;
      lastStats = "";
      statLines = 0;
    }
    if (seconds >= 0) probeClock = seconds;
  };

  var probeMsg = function (data) {
    if (probeLines >= PROBE_LIMIT) return;
    probeLines += 1;
    $.Msg(PROBE_TAG + " " + JSON.stringify(data));
  };

  var classesOf = function (panel) {
    var found = [];
    var names = [
      "LocalPlayer",
      "IsLocal",
      "Friendly",
      "Enemy",
      "Assist",
      "Killer",
      "Victim",
      "Local",
      "MyKill",
      "Involved",
    ];
    for (var i = 0; i < names.length; i++) {
      if (hasClass(panel, names[i])) found.push(names[i]);
    }
    return found;
  };

  var describe = function (panel, depth) {
    var node = {
      id: panel.id || "",
      t: panel.paneltype || "",
      c: classesOf(panel),
    };
    if (typeof panel.text === "string" && panel.text !== "") {
      node.x = panel.text.length > 40 ? panel.text.slice(0, 40) : panel.text;
    }
    // Hero image panels may carry the real hero, which a renamed skin cannot hide.
    var attrs = ["heroid", "heroname", "src", "image"];
    for (var at = 0; at < attrs.length; at++) {
      var raw = panel[attrs[at]];
      if (raw !== undefined && raw !== null && raw !== "")
        node[attrs[at]] = String(raw);
    }
    var tokens = {};
    for (var i = 0; i < PROBE_TOKENS.length; i++) {
      var value = resolve(PROBE_TOKENS[i], panel);
      if (value !== null) tokens[PROBE_TOKENS[i]] = value;
    }
    if (Object.keys(tokens).length > 0) node.v = tokens;
    if (depth < 5) {
      var children = childrenOf(panel);
      if (children.length > 0) {
        node.k = [];
        for (var j = 0; j < children.length && j < 12; j++) {
          node.k.push(describe(children[j], depth + 1));
        }
      }
    }
    return node;
  };

  var probeMatches = function (panel, found, depth) {
    if (depth > 14) return;
    var children = childrenOf(panel);
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (child.id && PROBE_PATTERN.test(child.id)) found.push(child);
      probeMatches(child, found, depth + 1);
    }
  };

  var probe = function () {
    var top = hudRoot();
    if (!top) return;
    probeNewMatch();
    if (!probeHeroShown) {
      // Same lookup as the roster, which does find the local player.
      var mine = [];
      findPlayerPanels(root, mine, 0);
      for (var m = 0; m < mine.length; m++) {
        if (!hasClass(mine[m], "LocalPlayer")) continue;
        probeHeroShown = true;
        $.Msg(
          PROBE_TAG + " " + JSON.stringify({ local: describe(mine[m], 0) }),
        );
      }
    }
    // The local player's own kills and assists, as the kill-streak panel reads them.
    if (
      probeTicks % 10 === 0 ||
      !probeStreak ||
      (probeStreak.IsValid && !probeStreak.IsValid())
    ) {
      probeStreak = top.FindChildTraverse
        ? top.FindChildTraverse("KillStreakText")
        : null;
    }
    var streak = probeStreak;
    if (streak) {
      var stats = {};
      for (var st = 0; st < STAT_TOKENS.length; st++) {
        stats[STAT_TOKENS[st]] = resolve(STAT_TOKENS[st], streak);
      }
      var statsLine = JSON.stringify(stats);
      if (statsLine !== lastStats) {
        lastStats = statsLine;
        // Own budget: the feed panels churn in fights and would use up the shared one.
        if (statLines < PROBE_LIMIT) {
          statLines += 1;
          $.Msg(
            PROBE_TAG +
              " " +
              JSON.stringify({ stats: stats, clock: readClock() }),
          );
        }
      }
    }
    // The full walk is costly, so it reruns every tenth tick only.
    if (probeTicks % 10 === 0) {
      probeFound = [];
      probeMatches(top, probeFound, 0);
    }
    probeTicks += 1;
    var found = probeFound;
    if (!probeListed && found.length > 0) {
      probeListed = true;
      var ids = [];
      for (var i = 0; i < found.length && i < 80; i++) {
        ids.push(
          (found[i].id || "") +
            ":" +
            (found[i].paneltype || "") +
            ":" +
            childrenOf(found[i]).length,
        );
      }
      probeMsg({ list: ids });
    }
    for (var j = 0; j < found.length; j++) {
      var panel = found[j];
      if (panel.IsValid && !panel.IsValid()) continue;
      var children = childrenOf(panel);
      // Entries come and go, so a change shows in the newest ones, not the count.
      // Depth 4 keeps the signature to one level: a deep walk every tick made the game hitch.
      var first = children.length > 0 ? describe(children[0], 4) : null;
      var last =
        children.length > 1 ? describe(children[children.length - 1], 4) : null;
      var self = children.length === 0 ? describe(panel, 4) : null;
      var signature = JSON.stringify([first, last, self]);
      var key = (panel.id || "") + ":" + (panel.paneltype || "");
      var before = probeCounts[key];
      probeCounts[key] = signature;
      if (before === undefined || before === signature) continue;
      probeMsg({
        changed: panel.id,
        n: children.length,
        clock: readClock(),
        first: first,
        last: last,
        self: self,
      });
    }
  };

  var report = function () {
    elapsed += TICK_SECONDS;

    var panels = [];
    findPlayerPanels(root, panels, 0);

    if (panels.length > 0) {
      var players = [];
      for (var i = 0; i < panels.length; i++) {
        var player = readPlayer(panels[i]);
        if (player.me) player.ks = readStreak();
        players.push(player);
      }
      var line = JSON.stringify({
        v: VERSION,
        side: side(),
        clock: readClock(),
        players: players,
      });
      if (line !== lastLine || elapsed - lastEmit >= HEARTBEAT_SECONDS) {
        $.Msg(TAG + " " + line);
        lastLine = line;
        lastEmit = elapsed;
      }
    }

    // Two copies run, one per team panel; one roster is enough.
    if (side() === "friendly") readRoster();
    if (side() === "friendly") {
      try {
        probe();
      } catch (error) {}
    }
  };

  // A panel can disappear between two lookups. That costs one report, never
  // the rest of the match, so the next tick is scheduled whatever happens.
  var tick = function () {
    if (!root || (root.IsValid && !root.IsValid())) return;
    try {
      report();
    } catch (error) {}
    $.Schedule(TICK_SECONDS, tick);
  };

  $.Schedule(TICK_SECONDS, tick);
})();

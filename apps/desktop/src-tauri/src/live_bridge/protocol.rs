//! What the live bridge prints to `console.log`, and the scoreboard it adds up
//! to.
//!
//! The script reads the values the game puts on its top-bar player panels and
//! prints one line per team whenever they change, plus the pre-match versus
//! screen's roster once it is shown:
//!
//! ```text
//! 10/28 12:10:02 [PanoramaScript] [DMM-LIVE] {"v":2,"side":"friendly","clock":"6:25","players":[...]}
//! 10/28 12:09:40 [PanoramaScript] [DMM-LIVE-ROSTER] {"v":2,"teams":[{"players":[{"n":"Okaza","id":"7656..."}]}]}
//! ```

use std::collections::HashMap;

use chrono::{DateTime, Datelike, Local, NaiveDateTime, TimeZone};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

const BRIDGE_TAG: &str = "[DMM-LIVE] ";
const ROSTER_TAG: &str = "[DMM-LIVE-ROSTER] ";
/// Bumped whenever the wire format changes, here and in the script. Lines from
/// any other version are skipped, and the rebuilt script makes an installed
/// bridge read as outdated.
const BRIDGE_VERSION: u32 = 2;
/// SteamID64 of account 0 in the public universe.
const STEAM_ID64_BASE: u64 = 76_561_197_960_265_728;
/// Every console line starts with a `MM/DD HH:MM:SS` stamp.
const STAMP_LEN: usize = "MM/DD HH:MM:SS".len();

/// The game's two teams.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub enum Team {
  /// Team 2, the top bar's `TeamFriendly` slot.
  #[default]
  HiddenKing,
  /// Team 3, the top bar's `TeamEnemy` slot.
  Archmother,
}

/// One player as the top bar shows them. Fields the HUD could not resolve stay
/// `None` rather than reading as zero.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, rename_all = "camelCase")]
#[serde(rename_all = "camelCase")]
pub struct LiveScoreboardPlayer {
  pub name: String,
  /// The 32-bit account id deadlock-api keys players by, matched by name from
  /// the versus screen's roster. `None` when the screen did not list them.
  pub account_id: Option<u32>,
  pub hero_id: Option<u32>,
  pub hero_name: Option<String>,
  pub souls: Option<u32>,
  pub level: Option<i32>,
  pub kills: Option<i32>,
  /// The local player's HUD kill streak, which counts each kill at once and
  /// restarts on a death. `None` for everyone else.
  pub kill_streak: Option<i32>,
  pub deaths: Option<i32>,
  pub assists: Option<i32>,
  pub objective_damage: Option<i32>,
  pub is_local: bool,
  pub is_dead: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, rename_all = "camelCase")]
#[serde(rename_all = "camelCase")]
pub struct LiveScoreboard {
  /// Game time on the top bar's clock, in seconds.
  pub clock_seconds: Option<u32>,
  /// The local player's team, then the other one.
  pub friendly: Vec<LiveScoreboardPlayer>,
  pub enemy: Vec<LiveScoreboardPlayer>,
  /// Which team `friendly` is. The Hidden King until the local player shows up
  /// on the top bar.
  pub team: Team,
  /// When the newest scoreboard line was logged, in Unix milliseconds.
  #[ts(type = "number | null")]
  pub reported_at: Option<i64>,
}

/// What the bridge has reported since the lobby was created, as it reported it.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct BridgeState {
  /// The two top-bar team panels. Their ids (`TeamFriendly`, `TeamEnemy`) are
  /// fixed slots for teams 2 and 3, not relative to the local player, so which
  /// one is "friendly" is decided by where the local player sits.
  slots: [Vec<LiveScoreboardPlayer>; 2],
  clock_seconds: Option<u32>,
  reported_at: Option<i64>,
  /// The versus screen's names and account ids. A name can be there twice.
  roster: Vec<(String, Option<u32>)>,
  /// Deaths seen live: the top bar's death count only refreshes now and then,
  /// while its dead flag follows every death.
  deaths_seen: HashMap<PlayerKey, DeathsSeen>,
  /// The same for kills: the top bar's count lags, the kill streak does not.
  kills_seen: HashMap<PlayerKey, KillsSeen>,
}

/// One player in one match: the team slot, the name and the hero's name. Names
/// repeat, but not on the same hero in one team. The panels' order is no help,
/// as it changes until the match starts; so can the hero, before anything counts.
type PlayerKey = (usize, String, Option<String>);

fn player_key(slot: usize, player: &LiveScoreboardPlayer) -> PlayerKey {
  (slot, player.name.clone(), player.hero_name.clone())
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct DeathsSeen {
  dead: bool,
  count: i32,
  shown: Option<i32>,
}

impl DeathsSeen {
  fn update(&mut self, shown: Option<i32>, dead: bool) {
    // A drop is a new match, as for kills.
    if let (Some(now), Some(before)) = (shown, self.shown)
      && now < before
    {
      self.count = 0;
    }
    if dead && !self.dead {
      self.count += 1;
    }
    self.dead = dead;
    self.shown = shown.or(self.shown);
  }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct KillsSeen {
  shown: Option<i32>,
  streak: Option<i32>,
  /// Kills the streak counted that the top bar has not shown yet.
  pending: i32,
}

impl KillsSeen {
  fn update(&mut self, shown: Option<i32>, streak: Option<i32>) {
    let shown_rise = match (shown, self.shown) {
      // A drop is a new match.
      (Some(now), Some(before)) if now < before => {
        self.pending = 0;
        0
      }
      (Some(now), Some(before)) => now - before,
      _ => 0,
    };
    let streak_rise = match (streak, self.streak) {
      (Some(now), Some(before)) => (now - before).max(0),
      _ => 0,
    };
    // Net of both, since one report can show the same kill on each.
    self.pending = (self.pending + streak_rise - shown_rise).max(0);
    self.shown = shown.or(self.shown);
    self.streak = streak.or(self.streak);
  }
}

impl BridgeState {
  /// The account behind `name`, unless two players share it: no id is better
  /// than someone else's.
  fn account_of(&self, name: &str) -> Option<u32> {
    let on_board = self
      .slots
      .iter()
      .flatten()
      .filter(|player| player.name == name)
      .count();
    let mut listed = self.roster.iter().filter(|(listed, _)| listed == name);
    match (on_board, listed.next(), listed.next()) {
      (1, Some((_, id)), None) => *id,
      _ => None,
    }
  }

  /// The board as the UI shows it: the local player's team first, with the
  /// roster's account ids filled in.
  pub fn board(&self) -> LiveScoreboard {
    let local_slot = usize::from(self.slots[1].iter().any(|player| player.is_local));
    let with_accounts = |slot: usize| {
      self.slots[slot]
        .iter()
        .map(|player| {
          let key = player_key(slot, player);
          LiveScoreboardPlayer {
            account_id: self.account_of(&player.name),
            kills: player
              .kills
              .map(|shown| shown + self.kills_seen.get(&key).map_or(0, |seen| seen.pending)),
            deaths: match (player.deaths, self.deaths_seen.get(&key)) {
              (Some(shown), Some(seen)) => Some(shown.max(seen.count)),
              (shown, seen) => shown.or(seen.map(|seen| seen.count)),
            },
            ..player.clone()
          }
        })
        .collect()
    };
    LiveScoreboard {
      clock_seconds: self.clock_seconds,
      friendly: with_accounts(local_slot),
      enemy: with_accounts(1 - local_slot),
      team: if local_slot == 0 {
        Team::HiddenKing
      } else {
        Team::Archmother
      },
      reported_at: self.reported_at,
    }
  }
}

/// A line the bridge printed.
pub enum BridgeLine {
  /// One top-bar team panel, and when the line was logged.
  Scores {
    report: BridgeReport,
    reported_at: Option<i64>,
  },
  /// The versus screen's roster.
  Roster(RosterReport),
  /// A line from another bridge version, or one that does not parse. Skipped
  /// rather than clearing what is already on screen.
  Unreadable,
}

/// What `line` carries, or `None` when the bridge did not print it.
pub fn parse_line(line: &str) -> Option<BridgeLine> {
  if let Some(json) = after_tag(line, BRIDGE_TAG) {
    return Some(match parse_report(json) {
      Some(report) => BridgeLine::Scores {
        report,
        reported_at: line_time_ms(line),
      },
      None => BridgeLine::Unreadable,
    });
  }
  let json = after_tag(line, ROSTER_TAG)?;
  Some(parse_report(json).map_or(BridgeLine::Unreadable, BridgeLine::Roster))
}

impl BridgeState {
  /// Folds a bridge line into `state`, starting the board on the first one
  /// that carries anything.
  pub fn apply(state: &mut Option<Self>, line: BridgeLine) {
    match line {
      BridgeLine::Scores {
        report,
        reported_at,
      } => {
        let state = state.get_or_insert_with(Self::default);
        let players: Vec<LiveScoreboardPlayer> =
          report.players.into_iter().map(Into::into).collect();
        let slot = report.side.slot();
        for player in &players {
          let key = player_key(slot, player);
          state
            .kills_seen
            .entry(key.clone())
            .or_default()
            .update(player.kills, player.kill_streak);
          state
            .deaths_seen
            .entry(key)
            .or_default()
            .update(player.deaths, player.is_dead);
        }
        state.slots[slot] = players;
        if let Some(seconds) = report.clock.as_deref().and_then(clock_seconds) {
          state.clock_seconds = Some(seconds);
        }
        if reported_at.is_some() {
          state.reported_at = reported_at;
        }
      }
      BridgeLine::Roster(report) => {
        state.get_or_insert_with(Self::default).roster = report
          .teams
          .into_iter()
          .flat_map(|team| team.players)
          .filter_map(|entry| Some((entry.n?, entry.id.as_deref().and_then(account_id))))
          .collect();
      }
      BridgeLine::Unreadable => {}
    }
  }
}

fn after_tag<'a>(line: &'a str, tag: &str) -> Option<&'a str> {
  line.find(tag).map(|start| &line[start + tag.len()..])
}

/// Every report carries the bridge version beside its own fields.
#[derive(Deserialize)]
struct Versioned<T> {
  v: u32,
  #[serde(flatten)]
  report: T,
}

/// `json` as a report of this bridge version.
fn parse_report<T: DeserializeOwned>(json: &str) -> Option<T> {
  let Versioned { v, report } = serde_json::from_str::<Versioned<T>>(json).ok()?;
  (v == BRIDGE_VERSION).then_some(report)
}

/// When a console line was logged, from its stamp, in Unix milliseconds.
pub fn line_time_ms(line: &str) -> Option<i64> {
  line
    .get(..STAMP_LEN)
    .and_then(|stamp| log_time_ms(stamp, Local::now()))
}

/// The top-bar team panel a report comes from. A side the bridge does not
/// know fails to parse, so the report is skipped.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Side {
  Friendly,
  Enemy,
}

impl Side {
  /// The panel's index in [`BridgeState`]'s slots.
  fn slot(self) -> usize {
    match self {
      Self::Friendly => 0,
      Self::Enemy => 1,
    }
  }
}

/// The bridge's wire format. Keys are short because a line is written every
/// time a number on the scoreboard changes.
#[derive(Deserialize)]
pub struct BridgeReport {
  side: Side,
  clock: Option<String>,
  players: Vec<BridgePlayer>,
}

#[derive(Deserialize)]
struct BridgePlayer {
  n: Option<String>,
  hid: Option<u32>,
  hn: Option<String>,
  s: Option<String>,
  l: Option<i32>,
  k: Option<i32>,
  /// The local player's kill streak; it counts each kill at once.
  ks: Option<i32>,
  d: Option<i32>,
  a: Option<i32>,
  o: Option<i32>,
  me: Option<bool>,
  dead: Option<bool>,
}

#[derive(Deserialize)]
pub struct RosterReport {
  teams: Vec<RosterTeam>,
}

#[derive(Deserialize)]
struct RosterTeam {
  players: Vec<RosterEntry>,
}

#[derive(Deserialize)]
struct RosterEntry {
  n: Option<String>,
  /// The account behind the avatar, as a SteamID64 or a 32-bit account id.
  id: Option<String>,
}

impl From<BridgePlayer> for LiveScoreboardPlayer {
  fn from(player: BridgePlayer) -> Self {
    Self {
      name: player.n.unwrap_or_default(),
      account_id: None,
      hero_id: player.hid,
      // `#` until the hero has loaded.
      hero_name: player.hn.filter(|name| name != "#"),
      souls: player.s.as_deref().and_then(parse_souls),
      // -1 until the match starts.
      level: player.l.filter(|level| *level >= 0),
      kills: player.k,
      kill_streak: player.ks,
      deaths: player.d,
      assists: player.a,
      objective_damage: player.o,
      is_local: player.me.unwrap_or(false),
      is_dead: player.dead.unwrap_or(false),
    }
  }
}

/// Souls as the top bar prints them: `"980"`, `"9,870"` or `"12.3k"`. The bar
/// styles the thousands suffix, so the raw text reads `2.0<span class="demote">k</span>`.
fn parse_souls(text: &str) -> Option<u32> {
  let text = crate::utils::strip_tags(text);
  let text = text.trim();
  let end = text
    .find(|c: char| !c.is_ascii_digit() && !matches!(c, '.' | ','))
    .unwrap_or(text.len());
  let (number, suffix) = text.split_at(end);
  match suffix.trim() {
    "" => number.replace(',', "").parse().ok(),
    // Street Brawl's score.
    "pts" => None,
    // Each language has its own word for thousands and its own decimal mark.
    _ => {
      let thousands: f64 = number.replace(',', ".").parse().ok()?;
      Some((thousands * 1000.0).round() as u32)
    }
  }
}

/// `"12:34"` or `"1:02:03"` as seconds; `None` for anything else, including
/// the countdown before the horn.
fn clock_seconds(clock: &str) -> Option<u32> {
  let parts: Vec<&str> = clock.trim().split(':').collect();
  let well_formed = (2..=3).contains(&parts.len())
    && parts.iter().enumerate().all(|(index, part)| {
      !part.is_empty()
        && part.bytes().all(|byte| byte.is_ascii_digit())
        && (index == 0 || part.len() <= 2)
    });
  if !well_formed {
    return None;
  }
  parts.iter().try_fold(0u32, |total, part| {
    total.checked_mul(60)?.checked_add(part.parse().ok()?)
  })
}

/// An account id from either a SteamID64 or a bare 32-bit account id.
fn account_id(raw: &str) -> Option<u32> {
  let value: u64 = raw.trim().parse().ok()?;
  let account = value.checked_sub(STEAM_ID64_BASE).unwrap_or(value);
  u32::try_from(account).ok().filter(|id| *id > 0)
}

/// A console line's `MM/DD HH:MM:SS` stamp, which is local time without a
/// year, as Unix milliseconds. A stamp more than a day ahead of `now` is from
/// last year: a late December line read on January 1st.
fn log_time_ms(stamp: &str, now: DateTime<Local>) -> Option<i64> {
  let at_year = |year: i32| {
    let at = NaiveDateTime::parse_from_str(&format!("{year}/{stamp}"), "%Y/%m/%d %H:%M:%S").ok()?;
    Local
      .from_local_datetime(&at)
      .earliest()
      .map(|at| at.timestamp_millis())
  };
  let reported = at_year(now.year())?;
  if reported - now.timestamp_millis() > 24 * 60 * 60 * 1000 {
    return at_year(now.year() - 1);
  }
  Some(reported)
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::live_bridge::BRIDGE_SOURCE;

  #[test]
  fn the_script_prints_what_this_parser_reads() {
    for declaration in [
      format!("var VERSION = {BRIDGE_VERSION};"),
      format!("var TAG = \"{}\";", BRIDGE_TAG.trim_end()),
      format!("var ROSTER_TAG = \"{}\";", ROSTER_TAG.trim_end()),
    ] {
      assert!(BRIDGE_SOURCE.contains(&declaration), "{declaration}");
    }
  }

  fn report(dead: bool, deaths: i32) -> BridgeLine {
    let line = format!(
      r#"12/16 10:30:00 [PanoramaScript] [DMM-LIVE] {{"v":{BRIDGE_VERSION},"side":"friendly","players":[{{"n":"me","me":true,"d":{deaths},"dead":{dead}}}]}}"#
    );
    parse_line(&line).expect("a bridge line")
  }

  fn local_deaths(state: &Option<BridgeState>) -> Option<i32> {
    let board = state.as_ref().expect("a board").board();
    board
      .friendly
      .iter()
      .find(|p| p.is_local)
      .and_then(|p| p.deaths)
  }

  #[test]
  fn counts_deaths_as_they_happen_when_the_top_bar_lags() {
    let mut state = None;
    for dead in [false, true, true, false, true, false] {
      BridgeState::apply(&mut state, report(dead, 0));
    }
    assert_eq!(local_deaths(&state), Some(2));
  }

  #[test]
  fn trusts_the_top_bar_once_it_catches_up() {
    let mut state = None;
    BridgeState::apply(&mut state, report(true, 0));
    BridgeState::apply(&mut state, report(false, 5));
    assert_eq!(local_deaths(&state), Some(5));
  }

  #[test]
  fn starts_deaths_over_with_a_new_match() {
    let mut state = None;
    BridgeState::apply(&mut state, report(true, 0));
    BridgeState::apply(&mut state, report(false, 1));
    BridgeState::apply(&mut state, report(true, 1));
    BridgeState::apply(&mut state, report(false, 2));
    BridgeState::apply(&mut state, report(false, 0));
    assert_eq!(local_deaths(&state), Some(0));
  }

  #[test]
  fn leaves_out_the_level_and_hero_the_game_has_not_set_yet() {
    let line = format!(
      r##"12/16 10:30:00 [PanoramaScript] [DMM-LIVE] {{"v":{BRIDGE_VERSION},"side":"friendly","players":[{{"n":"me","me":true,"hn":"#","l":-1}},{{"n":"other","hn":"Haze","l":0}}]}}"##
    );
    let mut state = None;
    BridgeState::apply(&mut state, parse_line(&line).expect("a bridge line"));
    let players = state.expect("a board").board().friendly;
    assert_eq!((players[0].level, &players[0].hero_name), (None, &None));
    assert_eq!(players[1].level, Some(0));
    assert_eq!(players[1].hero_name.as_deref(), Some("Haze"));
  }

  fn kills_report(kills: i32, streak: i32) -> BridgeLine {
    let line = format!(
      r#"12/16 10:30:00 [PanoramaScript] [DMM-LIVE] {{"v":{BRIDGE_VERSION},"side":"friendly","players":[{{"n":"me","me":true,"k":{kills},"ks":{streak}}}]}}"#
    );
    parse_line(&line).expect("a bridge line")
  }

  fn local_kills(state: &Option<BridgeState>) -> Option<i32> {
    let board = state.as_ref().expect("a board").board();
    board
      .friendly
      .iter()
      .find(|p| p.is_local)
      .and_then(|p| p.kills)
  }

  #[test]
  fn counts_kills_from_the_streak_while_the_top_bar_lags() {
    // A real match: the top bar's kills refresh in batches, the streak at once.
    let trace = [
      ((3, 0), 3),
      ((3, 1), 4),
      ((3, 2), 5),
      ((3, 5), 8),
      ((3, 0), 8),
      ((8, 0), 8),
      ((8, 1), 9),
      ((8, 0), 9),
      ((8, 1), 10),
      ((8, 0), 10),
      ((8, 1), 11),
      ((11, 1), 11),
      ((11, 2), 12),
    ];
    let mut state = None;
    for ((kills, streak), shown) in trace {
      BridgeState::apply(&mut state, kills_report(kills, streak));
      assert_eq!(local_kills(&state), Some(shown), "at k={kills} ks={streak}");
    }
  }

  #[test]
  fn counts_a_kill_once_when_the_top_bar_and_the_streak_show_it_together() {
    let mut state = None;
    BridgeState::apply(&mut state, kills_report(3, 0));
    BridgeState::apply(&mut state, kills_report(4, 1));
    assert_eq!(local_kills(&state), Some(4));
    BridgeState::apply(&mut state, kills_report(4, 3));
    BridgeState::apply(&mut state, kills_report(7, 4));
    assert_eq!(local_kills(&state), Some(7));
  }

  #[test]
  fn starts_kills_over_with_a_new_match() {
    let mut state = None;
    BridgeState::apply(&mut state, kills_report(17, 7));
    BridgeState::apply(&mut state, kills_report(0, 0));
    assert_eq!(local_kills(&state), Some(0));
  }

  fn team_report(side: &str, players: &str) -> BridgeLine {
    let line = format!(
      r#"12/16 10:30:00 [PanoramaScript] [DMM-LIVE] {{"v":{BRIDGE_VERSION},"side":"{side}","players":[{players}]}}"#
    );
    parse_line(&line).expect("a bridge line")
  }

  #[test]
  fn players_with_the_same_name_keep_their_own_counts() {
    let mut state = None;
    for (dead, streak) in [(false, 0), (true, 1), (false, 2), (true, 2)] {
      BridgeState::apply(
        &mut state,
        team_report(
          "friendly",
          &format!(
            r#"{{"n":"Sam","hn":"Haze","me":true,"k":3,"ks":{streak},"d":0,"dead":{dead}}},{{"n":"Sam","hn":"Abrams","k":1,"d":0,"dead":false}}"#
          ),
        ),
      );
      // The other team can have the same name on the same hero.
      BridgeState::apply(
        &mut state,
        team_report(
          "enemy",
          r#"{"n":"Sam","hn":"Haze","k":0,"d":0,"dead":false}"#,
        ),
      );
    }
    let board = state.expect("a board").board();
    let counts = |players: &[LiveScoreboardPlayer]| {
      players
        .iter()
        .map(|player| (player.kills, player.deaths))
        .collect::<Vec<_>>()
    };
    assert_eq!(
      counts(&board.friendly),
      [(Some(5), Some(2)), (Some(1), Some(0))]
    );
    assert_eq!(counts(&board.enemy), [(Some(0), Some(0))]);
  }

  #[test]
  fn gives_no_account_to_a_name_two_players_share() {
    let accounts = |roster: &str, players: &str| {
      let line =
        format!(r#"[DMM-LIVE-ROSTER] {{"v":{BRIDGE_VERSION},"teams":[{{"players":[{roster}]}}]}}"#);
      let mut state = None;
      BridgeState::apply(&mut state, parse_line(&line).expect("a roster line"));
      BridgeState::apply(&mut state, team_report("friendly", players));
      let board = state.expect("a board").board();
      board
        .friendly
        .iter()
        .map(|player| player.account_id)
        .collect::<Vec<_>>()
    };
    let sam = r#"{"n":"Sam","id":"11"}"#;
    let kim = r#"{"n":"Kim","id":"33"}"#;
    let on_board = r#"{"n":"Sam","hn":"Haze"},{"n":"Kim","hn":"Seven"}"#;

    assert_eq!(
      accounts(&format!("{sam},{kim}"), on_board),
      [Some(11), Some(33)]
    );
    // The other one may be a player, or a bot without an id.
    for other in [r#"{"n":"Sam","id":"22"}"#, r#"{"n":"Sam","id":null}"#] {
      assert_eq!(
        accounts(&format!("{sam},{other},{kim}"), on_board),
        [None, Some(33)]
      );
    }
    // A player the roster missed.
    assert_eq!(
      accounts(sam, r#"{"n":"Sam","hn":"Haze"},{"n":"Sam","hn":"Abrams"}"#),
      [None, None]
    );
  }

  #[test]
  fn parses_souls_the_way_the_top_bar_prints_them() {
    assert_eq!(parse_souls("980"), Some(980));
    assert_eq!(parse_souls("9,870"), Some(9_870));
    assert_eq!(parse_souls("12.3k"), Some(12_300));
    assert_eq!(
      parse_souls(r#"2.0<span class="demote">k</span>"#),
      Some(2_000)
    );
    assert_eq!(parse_souls("?"), None);
  }

  #[test]
  fn parses_souls_in_the_other_game_languages() {
    // From the game's own top-bar texts: French, German, Latin American
    // Spanish, Polish, Russian, Indonesian and Ukrainian.
    for (text, souls) in [
      ("9,8\u{a0}<span class=\"demote\">k</span>", 9_800),
      ("9.8 <span class=\"demote\">Tsd.</span>", 9_800),
      ("12<span class=\"demote\">mil</span>", 12_000),
      ("9,8 <span class=\"demote\">tys.</span>", 9_800),
      ("12 <span class=\"demote\">т.</span>", 12_000),
      ("9,8<span class=\"demote\">k</span>", 9_800),
      ("9,8<span class=\"demote\">т</span>", 9_800),
    ] {
      assert_eq!(parse_souls(text), Some(souls), "{text}");
    }
    // Street Brawl's score is not in thousands.
    assert_eq!(parse_souls("530<span>pts</span>"), None);
    assert_eq!(parse_souls("-5"), None);
  }

  #[test]
  fn reads_the_clock_and_nothing_else() {
    assert_eq!(clock_seconds("12:34"), Some(754));
    assert_eq!(clock_seconds("1:02:03"), Some(3723));
    assert_eq!(clock_seconds("-0:10"), None);
    assert_eq!(clock_seconds("12:345"), None);
    assert_eq!(clock_seconds("soon"), None);
  }

  #[test]
  fn dates_a_log_stamp_in_the_year_it_was_written() {
    let now = Local.with_ymd_and_hms(2027, 1, 1, 0, 0, 5).unwrap();
    let new_year = Local.with_ymd_and_hms(2027, 1, 1, 0, 0, 1).unwrap();
    let new_years_eve = Local.with_ymd_and_hms(2026, 12, 31, 23, 59, 58).unwrap();

    assert_eq!(
      log_time_ms("01/01 00:00:01", now),
      Some(new_year.timestamp_millis())
    );
    assert_eq!(
      log_time_ms("12/31 23:59:58", now),
      Some(new_years_eve.timestamp_millis())
    );
    assert_eq!(log_time_ms("04:25:53 Chan", now), None);
  }
}

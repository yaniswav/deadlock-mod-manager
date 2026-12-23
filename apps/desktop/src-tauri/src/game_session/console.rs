//! The clean-shutdown lines Deadlock prints to `game/citadel/console.log` when
//! it quits normally. The log only exists with `-condebug`, and the next
//! launch truncates it.

use std::path::Path;

use chrono::{DateTime, Utc};

pub use deadlock_discord_presence::console_log_path;

const TAIL_BYTES: u64 = 8 * 1024;
const COPY_PREFIX: &str = "console-";
const KEPT_COPIES: usize = 10;

/// engine2.dll prints these as the last lines of a normal quit
/// (`ShutdownSource2Logging` is the very last).
const SHUTDOWN_MARKERS: [&str; 2] = ["ShutdownSource2Logging", "Source2Shutdown"];

fn has_shutdown_marker(tail: &str) -> bool {
  SHUTDOWN_MARKERS.iter().any(|marker| tail.contains(marker))
}

/// `None` when the log is missing; `Some(false)` when it ends without the
/// shutdown lines.
pub fn ended_cleanly(path: &Path) -> Option<bool> {
  super::read_tail(path, TAIL_BYTES).map(|tail| has_shutdown_marker(&tail))
}

/// Whether a run that started at `started_at` wrote the shutdown lines. The
/// game truncates the log a few seconds after its process appears, so until
/// then the log still ends with the previous run's clean shutdown.
pub fn run_ended_cleanly(path: &Path, started_at: DateTime<Utc>) -> bool {
  let written_by_run = std::fs::metadata(path)
    .and_then(|metadata| metadata.modified())
    .is_ok_and(|modified| DateTime::<Utc>::from(modified) >= started_at);
  written_by_run && ended_cleanly(path) == Some(true)
}

/// Copies a finished run's log into `dir` as `console-<stamp>-<outcome>.log`,
/// since the next launch truncates it, and keeps only the newest copies.
/// Player names and accounts are masked: a log can name a whole lobby.
/// `stamp` must sort by time.
pub fn keep_copy(log: &Path, dir: &Path, stamp: &str, outcome: &str) -> std::io::Result<()> {
  std::fs::create_dir_all(dir)?;
  let log = std::fs::read(log)?;
  std::fs::write(
    dir.join(format!("{COPY_PREFIX}{stamp}-{outcome}.log")),
    super::console_privacy::mask(&String::from_utf8_lossy(&log)),
  )?;
  let mut copies: Vec<_> = std::fs::read_dir(dir)?
    .flatten()
    .map(|entry| entry.path())
    .filter(|path| {
      path
        .file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| name.starts_with(COPY_PREFIX) && name.ends_with(".log"))
    })
    .collect();
  copies.sort();
  for old in copies.iter().rev().skip(KEPT_COPIES) {
    std::fs::remove_file(old)?;
  }
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn keeps_the_newest_copies_and_nothing_else() {
    let game = tempfile::tempdir().unwrap();
    let log = game.path().join("console.log");
    std::fs::write(&log, "FPS: Avg=142.2\n").unwrap();
    let dir = game.path().join("copies");
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("notes.txt"), "mine").unwrap();

    for day in 1..=KEPT_COPIES + 2 {
      keep_copy(&log, &dir, &format!("202612{day:02}-120000"), "clean").unwrap();
    }

    let mut names: Vec<_> = std::fs::read_dir(&dir)
      .unwrap()
      .map(|entry| entry.unwrap().file_name().into_string().unwrap())
      .collect();
    names.sort();
    assert_eq!(names.len(), KEPT_COPIES + 1);
    assert_eq!(names[0], "console-20261203-120000-clean.log");
    assert!(names.contains(&"notes.txt".to_string()));
    assert_eq!(
      std::fs::read_to_string(dir.join("console-20261212-120000-clean.log")).unwrap(),
      "FPS: Avg=142.2\n"
    );
  }

  #[test]
  fn a_kept_copy_holds_no_player_name_or_account() {
    let game = tempfile::tempdir().unwrap();
    let log = game.path().join("console.log");
    let dir = game.path().join("copies");
    std::fs::write(
      &log,
      [
        r#"12/16 13:18:20 [PanoramaScript] [DMM-LIVE] {"v":3,"side":"friendly","clock":"1:02","players":[{"n":"Se\"cret","hn":"Haze","s":"1,200","me":true},{"n":"Secret","hn":"Abrams"}]}"#,
        r#"12/16 13:18:20 [PanoramaScript] [DMM-LIVE] {"v":3,"players":[{"hn":"Haze","n":"Secret cut off"#,
        r#"12/16 13:18:20 [PanoramaScript] [DMM-LIVE-ROSTER] {"v":3,"teams":[{"players":[{"n":"Secret","id":"76561190000000001"}]}]}"#,
        r#"12/16 13:18:20 [PanoramaScript] [DMM-LIVE] {"v":3,"players":[]}[Server] Client 0 'Secret' setting rate to 1"#,
        "12/16 13:18:21 [Prediction] Added prediction for player slot 3 (Secret (1))",
        "12/16 13:18:21 [Server] Client 0 'Sec'ret' setting rate to 786432",
        "12/16 13:18:21 [SignonState] Client 0 'Secret' signon state SIGNONSTATE_NONE -> SIGNONSTATE_CONNECTED",
        "12/16 13:18:21 [Server] Disconnect client 'Secret' from server: NETWORK_DISCONNECT_SHUTDOWN",
        "12/16 13:18:21 [Server] SV:  Sending full update to client Secret (reason:  initial update)",
        "12/16 13:18:21 [Server] SV: 0(Secret) changed min command queue size to 1",
        "12/16 13:18:21 [Server] [Secret] cl_interp_ratio='1', LerpTime=0",
        "12/16 13:18:21 [Server] CServerSideClientBase::Connect( name='Secret', userid=1, fake=0 )",
        r#"12/16 13:18:21 [Server] SV:  "Secret<1><[U:1:39734273]><>" STEAM USERID validated"#,
        "12/16 13:18:21 ClientPutInServer create new player controller [Secret]",
        "12/16 13:18:21 [NetSteamConn] Associating NetChan Secret @ Secret @ loopback:1 (loopback:1) with Steam Net Connection handle #1",
        "12/16 13:18:21 [NetSteamConn] Steam Net connection #1 pipe 'Secret' closed by peer, reason 1000: X",
        "12/16 13:18:21 [SteamNetSockets] [#1 UDP steamid:76561190000000001@127.0.0.1:50000 'Secret'] closed by peer (1000): X",
        "12/16 13:18:21 [Networking] Secret @ Secret @ loopback:1:  NetChan Setting Timeout to 30.00 seconds",
        "12/16 13:18:21 [Networking] Summary of connection [#1 UDP steamid:76561190000000001@127.0.0.1:50000 'Secret']:",
        "12/16 13:18:21 [Networking] Netchan 'Secret' closed unexpectedly: X",
        "12/16 13:18:21 [Networking] Netchan queued message new high water mark reached by Secret at 8 messages",
        r"12/16 13:18:21 Loading C:\Users\O'Secret\AppData\Local\cache.bin",
        r"12/16 13:18:21 USRLOCAL C:\Program Files (x86)\Steam\userdata\39734273\1422450\local",
        "12/16 13:18:21 CMsgGCToClientPartyEvent: { party_id: 5 event: k_eJoinedParty initiator_account_id: 39734273 }",
        "",
      ]
      .join("\r\n"),
    )
    .unwrap();

    keep_copy(&log, &dir, "20261216-131818", "clean").unwrap();

    let copy = std::fs::read_to_string(dir.join("console-20261216-131818-clean.log")).unwrap();
    let leaks: Vec<_> = copy
      .lines()
      .filter(|line| {
        ["Sec", "7656119", "39734273"]
          .iter()
          .any(|private| line.contains(private))
      })
      .collect();
    assert!(leaks.is_empty(), "{leaks:#?}");
    assert!(copy.contains(r#""hn":"Haze","s":"1,200","me":true"#));
    assert!(copy.contains("signon state SIGNONSTATE_NONE -> SIGNONSTATE_CONNECTED\r\n"));
    assert!(copy.contains("closed by peer (1000): X"));
  }

  #[test]
  fn a_kept_copy_leaves_other_lines_as_they_are() {
    let game = tempfile::tempdir().unwrap();
    let log = game.path().join("console.log");
    let lines = "12/16 13:18:21 [Client] Sending connect to =[A:1:123456:0]\r\n\
      12/16 13:18:21 [NetSteamConn] Associating NetChan server @ =[A:1:123456:0] with handle #1\r\n\
      12/16 13:18:21 [ResourceSystem] Failed loading resource \"panorama/images/users/a.vtex_c\"\r\n\
      Source2Shutdown\r\nShutdownSource2Logging";
    std::fs::write(&log, lines).unwrap();

    keep_copy(&log, game.path(), "20261216-131818", "crash").unwrap();

    assert_eq!(
      std::fs::read_to_string(game.path().join("console-20261216-131818-crash.log")).unwrap(),
      lines
    );
  }

  const CLEAN_TAIL: &str = "[HostStateManager] Host activate: Quitting\r\nDispatching EventAppShutdown_t {\r\nMainLoop returning\r\nSource2Shutdown\r\nShutdownSource2Logging\r\n";

  #[test]
  fn detects_the_shutdown_lines() {
    assert!(has_shutdown_marker(CLEAN_TAIL));
    assert!(has_shutdown_marker("...\nSource2Shutdown\n"));
  }

  #[test]
  fn a_log_that_stops_mid_game_is_not_clean() {
    assert!(!has_shutdown_marker(
      "[Client] CL:  Connected to '127.0.0.1:27015'\n[Server] SV:  Spawn Server: dl_midtown\n"
    ));
  }

  #[test]
  fn reads_only_the_end_of_a_long_log() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("console.log");
    let filler = "x".repeat(64 * 1024);

    std::fs::write(&path, format!("ShutdownSource2Logging\n{filler}\n")).unwrap();
    assert_eq!(ended_cleanly(&path), Some(false));

    std::fs::write(&path, format!("{filler}\n{CLEAN_TAIL}")).unwrap();
    assert_eq!(ended_cleanly(&path), Some(true));

    assert_eq!(ended_cleanly(&dir.path().join("missing.log")), None);
  }

  fn clean_log_written_at(path: &Path, written_at: DateTime<Utc>) {
    std::fs::write(path, CLEAN_TAIL).unwrap();
    std::fs::File::options()
      .write(true)
      .open(path)
      .unwrap()
      .set_modified(written_at.into())
      .unwrap();
  }

  #[test]
  fn the_previous_runs_shutdown_does_not_end_a_new_run() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("console.log");
    let started_at = Utc::now();

    clean_log_written_at(&path, started_at - chrono::Duration::seconds(60));
    assert!(!run_ended_cleanly(&path, started_at));

    clean_log_written_at(&path, started_at + chrono::Duration::seconds(60));
    assert!(run_ended_cleanly(&path, started_at));
  }

  #[test]
  fn a_running_game_or_a_missing_log_has_not_ended() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("console.log");
    let started_at = Utc::now() - chrono::Duration::seconds(60);

    assert!(!run_ended_cleanly(&path, started_at));
    std::fs::write(&path, "[Client] CL:  Connected\n").unwrap();
    assert!(!run_ended_cleanly(&path, started_at));
  }
}

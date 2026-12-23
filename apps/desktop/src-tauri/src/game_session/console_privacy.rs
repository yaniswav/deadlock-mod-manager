//! Takes player names and accounts out of a console.log copy. Names are found
//! by the shape of the lines that print them, so a player called "player"
//! does not damage the rest of the log.

use std::sync::LazyLock;

use regex::{Captures, Regex};

const BRIDGE_TAG: &str = "[DMM-LIVE]";
/// The roster and probe lines hold little but names and accounts.
const OTHER_BRIDGE_TAG: &str = "[DMM-LIVE-";

static BRIDGE_NAME: LazyLock<Regex> = LazyLock::new(|| pattern(r#""n":"(?:[^"\\]|\\.)*"#));

/// Group 2 is the name, between the text the game prints around it.
static GAME_NAMES: LazyLock<Vec<Regex>> = LazyLock::new(|| {
  [
    r"(prediction for player slot \d+ \()(.*)(\))",
    r"(Client \d+ ')(.*)(' (?:signon|setting) )",
    r"(Disconnect client ')(.*)(' from server)",
    r"(full update to client )(.*)( \(reason)",
    r"(SV: \d+\()(.*)(\) changed )",
    r"(\[Server\] \[)(.*)(\] cl_interp_ratio)",
    r"(Connect\( name=')(.*)(', userid=)",
    r#"(SV:\s+")(.*)(" STEAM USERID)"#,
    r"(new player controller \[)(.*)(\])",
    r"(NetChan )(.*)( @ )",
    r"(\[Networking\] )(.*)( @ .*NetChan )",
    r"(Netchan ')(.*)(' closed )",
    r"(high water mark reached by )(.*)( at \d+ messages)",
    r"(#\d+ pipe ')(.*)('(?:\]| closed ))",
    r"(#\d+ UDP \S+ ')(.*)('(?:\]| closed ))",
  ]
  .map(pattern)
  .into()
});

static ACCOUNTS: LazyLock<Regex> = LazyLock::new(|| pattern(r"7656119\d{10}|U:1:\d+"));
static ACCOUNT_FIELDS: LazyLock<Regex> =
  LazyLock::new(|| pattern(r"(?i)(userdata[\\/]+|account_?id: )\d+"));
static USER_FOLDER: LazyLock<Regex> =
  LazyLock::new(|| pattern(r#"(?i)([a-z]:[\\/]+users[\\/]+)[^\\/"\r\n]+"#));

fn pattern(source: &str) -> Regex {
  Regex::new(source).expect("valid regex")
}

pub(super) fn mask(log: &str) -> String {
  log.split_inclusive('\n').map(mask_line).collect()
}

fn mask_line(line: &str) -> String {
  if line.contains(OTHER_BRIDGE_TAG) {
    return String::new();
  }
  let mut line = if line.contains(BRIDGE_TAG) {
    BRIDGE_NAME.replace_all(line, r#""n":""#).into_owned()
  } else {
    line.to_owned()
  };
  for names in GAME_NAMES.iter() {
    line = names
      .replace(&line, |found: &Captures| {
        // The game calls the other end of a connection "server".
        let name = if &found[2] == "server" {
          "server"
        } else {
          "<name>"
        };
        format!("{}{name}{}", &found[1], &found[3])
      })
      .into_owned();
  }
  let line = ACCOUNTS.replace_all(&line, "<account>");
  let line = ACCOUNT_FIELDS.replace_all(&line, "${1}<account>");
  USER_FOLDER.replace_all(&line, "${1}<user>").into_owned()
}

//! Takes the user's folder name and Steam accounts out of text that leaves the
//! computer, such as a log attached to a bug report.

use std::sync::LazyLock;

use regex::Regex;

static MASKS: LazyLock<[(Regex, &str); 4]> = LazyLock::new(|| {
  [
    (r"7656119\d{10}|U:1:\d+", "<account>"),
    (r"(?i)(userdata[\\/]+|account_?id: )\d+", "${1}<account>"),
    // Windows names can hold spaces and apostrophes, but none of the excluded
    // characters. Wine shows the Linux folders on Z:.
    (
      r#"(?i)((?:[a-z]:[\\/]+users|z:[\\/]+(?:(?:var[\\/]+)?home|(?:run[\\/]+)?media))[\\/]+)[^\\/:*?"<>|\r\n]+"#,
      "${1}<user>",
    ),
    (
      r#"((?:^|[^\w.-])(?:(?:/var)?/home|/Users|(?:/run)?/media)/)[^/\s"':),]+"#,
      "${1}<user>",
    ),
  ]
  .map(|(pattern, replacement)| (Regex::new(pattern).expect("valid regex"), replacement))
});

pub fn mask(text: String) -> String {
  MASKS.iter().fold(text, |text, (pattern, replacement)| {
    pattern.replace_all(&text, *replacement).into_owned()
  })
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn hides_the_user_folder_on_every_system() {
    for (text, masked) in [
      (r"C:\Users\Zoé O'Neil\mods", r"C:\Users\<user>\mods"),
      (r#""C:\\Users\\zoe\\mods""#, r#""C:\\Users\\<user>\\mods""#),
      ("file:///C:/Users/zoe/a", "file:///C:/Users/<user>/a"),
      (r"\\?\C:\Users\zoe: denied", r"\\?\C:\Users\<user>: denied"),
      (r"Z:\home\zoe\mods", r"Z:\home\<user>\mods"),
      ("/home/zoe/.steam", "/home/<user>/.steam"),
      ("at /var/home/zoe: denied", "at /var/home/<user>: denied"),
      ("path=/Users/zoe/Library", "path=/Users/<user>/Library"),
      ("file:///home/zoe/a", "file:///home/<user>/a"),
      ("/run/media/zoe/Games", "/run/media/<user>/Games"),
      ("/media/zoe/Games", "/media/<user>/Games"),
      // An SD card without a user folder looks the same, so its name goes too.
      ("/run/media/mmcblk0p1/a", "/run/media/<user>/a"),
      (r"Z:\run\media\zoe\Games", r"Z:\run\media\<user>\Games"),
    ] {
      assert_eq!(mask(text.into()), masked);
      assert_eq!(mask(masked.into()), masked);
    }
  }

  #[test]
  fn leaves_other_text_alone() {
    for text in [
      "GET https://example.com/home/news 404",
      "panorama/images/users/a.vtex_c",
      r"D:\Steam\steamapps\common\Deadlock",
      r"D:\Home\SteamLibrary\steamapps",
      "Session 20261216-131818 took 7656119 ms",
    ] {
      assert_eq!(mask(text.into()), text);
    }
  }
}

//! Builds a map overlay: an original map VPK repacked with identical entries,
//! plus the cosmetic files of skins and the base game's files that hide the
//! skins mounted at launch.

use std::collections::{BTreeSet, HashSet};
use std::path::{Path, PathBuf};

use source2_model::vpk_extract::VpkArchive;

use super::SquadsOverlayRefusal;
use crate::errors::Error;

/// What draws or voices a hero; never scripts, vdata or the rest of panorama.
/// Hero and ability icons that heroes.vdata and abilities.vdata name stay as
/// loaded at startup; other hero images may load lazily and update.
///
/// Experiment, not verified in game: sounds and sound events, on the
/// assumption that the game reads them again at world load as it does models.
const COSMETIC_PREFIXES: [&str; 6] = [
  "models/",
  "materials/",
  "particles/",
  "panorama/images/heroes/",
  "sounds/",
  "soundevents/",
];

/// The skin and base-game bytes one overlay may add to its map; the map's own
/// bytes do not count. `pack_directory` holds the whole archive in memory next
/// to a running game. The `tooLarge` refusal text names this cap.
pub(super) const MAX_SKIN_BYTES: u64 = 384 << 20;

pub(super) enum BuildError {
  Refused(SquadsOverlayRefusal),
  Failed(Error),
}

impl From<Error> for BuildError {
  fn from(error: Error) -> Self {
    Self::Failed(error)
  }
}

fn failed(message: String) -> BuildError {
  BuildError::Failed(Error::InvalidInput(message))
}

fn open(path: &Path) -> Result<VpkArchive, BuildError> {
  VpkArchive::open(path)
    .map_err(|error| failed(format!("Could not read {}: {error}", path.display())))
}

fn entry_key(path: &str) -> String {
  path.replace('\\', "/").to_ascii_lowercase()
}

fn is_cosmetic(key: &str) -> bool {
  COSMETIC_PREFIXES
    .iter()
    .any(|prefix| key.starts_with(prefix))
}

/// Writes the overlay for the map copy at `original` into `work`, and returns
/// its path. `work` must be outside the game folder: everything is unpacked there.
///
/// `skins` are shown: one list of VPKs per pick, in the order the game mounts
/// that mod's paks. Within a pick the first VPK shipping a path wins, as the
/// lowest pak does in game (variants of one skin often all ship the model);
/// two picks shipping the same path are refused.
///
/// Every cosmetic path a `hidden` pak ships that no skin and no map file does
/// gets the base game's file from `vanilla`, which is only opened when there is
/// one; paths the base game lacks are left out. Together they may add at most
/// `max_skin_bytes`.
///
/// shortcut: a hidden path that another, still shown mounted pak also ships
/// gets the base game's file too. Leave such paths out if skins sharing
/// files across heroes turn up.
pub(super) fn build_overlay(
  original: &Path,
  (skins, hidden): (&[Vec<PathBuf>], &[PathBuf]),
  vanilla: &Path,
  work: &Path,
  max_skin_bytes: u64,
) -> Result<PathBuf, BuildError> {
  let map = open(original)?;
  let map_entries = map.list_entries();
  let map_keys: HashSet<String> = map_entries.iter().map(|path| entry_key(path)).collect();

  // Every skin is checked from its directory before anything is unpacked.
  let mut skin_keys = HashSet::new();
  let mut skin_bytes = 0u64;
  let mut selections = Vec::new();
  for pick in skins {
    let mut pick_keys = HashSet::new();
    for skin in pick {
      let archive = open(skin)?;
      let mut selected = Vec::new();
      for entry in archive.list_entries() {
        let key = entry_key(&entry);
        if !is_cosmetic(&key) {
          continue;
        }
        if map_keys.contains(&key) {
          return Err(BuildError::Refused(SquadsOverlayRefusal::MapOverlap {
            path: key,
          }));
        }
        if !pick_keys.insert(key.clone()) {
          continue;
        }
        if !skin_keys.insert(key.clone()) {
          return Err(BuildError::Refused(SquadsOverlayRefusal::SkinCollision {
            path: key,
          }));
        }
        skin_bytes += archive.entry_size(&entry).unwrap_or(0);
        selected.push(entry);
      }
      selections.push((skin, archive, selected));
    }
  }

  let mut backfill = BTreeSet::new();
  for pak in hidden {
    for entry in open(pak)?.list_entries() {
      let key = entry_key(&entry);
      if is_cosmetic(&key) && !skin_keys.contains(&key) && !map_keys.contains(&key) {
        backfill.insert(key);
      }
    }
  }
  // Opened per build, not cached: its index takes hundreds of MB next to the game.
  let base_game = if backfill.is_empty() {
    None
  } else {
    Some(open(vanilla)?)
  };
  let mut vanilla_entries = Vec::new();
  if let Some(base_game) = &base_game {
    for key in backfill {
      if let Some(size) = base_game.entry_size(&key) {
        skin_bytes += size;
        vanilla_entries.push(key);
      }
    }
  }
  if skin_bytes > max_skin_bytes {
    return Err(BuildError::Refused(SquadsOverlayRefusal::TooLarge));
  }

  let tree = work.join("tree");
  let extracted = map
    .extract_all_to(&tree)
    .map_err(|error| failed(format!("Could not unpack the map: {error}")))?;
  if extracted != map_entries.len() || map_keys.len() != map_entries.len() {
    return Err(failed(format!(
      "The map has {} entries but only {extracted} unpack to distinct files",
      map_entries.len()
    )));
  }
  for (skin, archive, selected) in selections {
    let written = archive
      .extract_entries_to(&tree, &selected)
      .map_err(|error| failed(format!("Could not unpack {}: {error}", skin.display())))?;
    if written != selected.len() {
      return Err(failed(format!(
        "{} has entries that cannot be unpacked safely",
        skin.display()
      )));
    }
  }
  if let Some(base_game) = base_game {
    let written = base_game
      .extract_entries_to(&tree, &vanilla_entries)
      .map_err(|error| failed(format!("Could not read the base game's files: {error}")))?;
    if written != vanilla_entries.len() {
      return Err(failed(
        "Some of the base game's files cannot be unpacked safely".into(),
      ));
    }
  }

  let output = work.join("overlay.vpk");
  let expected = map_entries.len() + skin_keys.len() + vanilla_entries.len();
  let packed_count = vpkmanager::pack_directory(&tree, &output)
    .map_err(|error| failed(format!("Could not pack the overlay: {error}")))?;
  if packed_count != expected {
    return Err(failed(format!(
      "Packed {packed_count} files, expected {expected}"
    )));
  }
  // The unpacked copy of a map is as large as the map; only the archive is needed now.
  let _ = std::fs::remove_dir_all(&tree);
  verify_map_entries(&map, &map_entries, &output)?;
  Ok(output)
}

/// `pack_directory` lowercases paths and rejects extension-less files, so every
/// map entry is read back from the packed file and compared byte for byte.
fn verify_map_entries(
  map: &VpkArchive,
  entries: &[String],
  packed: &Path,
) -> Result<(), BuildError> {
  let packed = open(packed)?;
  for entry in entries {
    let original = map
      .extract_entry(entry)
      .map_err(|error| failed(format!("Could not read map entry {entry}: {error}")))?;
    let repacked = packed.extract_entry(entry).map_err(|error| {
      failed(format!(
        "Map entry {entry} is missing after packing: {error}"
      ))
    })?;
    if original != repacked {
      return Err(failed(format!("Map entry {entry} changed while packing")));
    }
  }
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;

  const GAME: &str = r"C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel";

  /// Reads the installed game's pak01 and start.vpk; writes only to a temp
  /// folder. A hidden pak shipping one hero model gets the base game's bytes.
  #[test]
  #[ignore = "reads the installed game"]
  fn real_pak01_backfills_a_hero_model() {
    let vanilla = Path::new(GAME).join("pak01_dir.vpk");
    let pak01 = open(&vanilla).ok().unwrap();
    let path = pak01
      .list_entries()
      .into_iter()
      .find(|entry| entry_key(entry).starts_with("models/heroes"))
      .unwrap();
    let bytes = pak01.extract_entry(&path).unwrap();
    drop(pak01);

    let work = tempfile::tempdir().unwrap();
    let copy = work.path().join("original.vpk");
    std::fs::copy(Path::new(GAME).join("maps").join("start.vpk"), &copy).unwrap();
    let tree = work.path().join("hidden");
    let file = tree.join(&path);
    std::fs::create_dir_all(file.parent().unwrap()).unwrap();
    std::fs::write(&file, b"a skin").unwrap();
    let hidden = work.path().join("hidden.vpk");
    vpkmanager::pack_directory(&tree, &hidden).unwrap();

    let packed = match build_overlay(
      &copy,
      (&[], &[hidden]),
      &vanilla,
      work.path(),
      MAX_SKIN_BYTES,
    ) {
      Ok(packed) => packed,
      Err(BuildError::Refused(reason)) => panic!("refused: {reason:?}"),
      Err(BuildError::Failed(error)) => panic!("failed: {error}"),
    };
    println!("{path}: {} bytes from pak01", bytes.len());
    assert_eq!(
      open(&packed).ok().unwrap().extract_entry(&path).unwrap(),
      bytes
    );
  }

  /// Builds an overlay of the installed game's map, read in place; writes only
  /// to a temp folder.
  fn round_trip(map: &str) {
    let original = Path::new(GAME).join("maps").join(map);
    let work = tempfile::tempdir().unwrap();
    let entries = open(&original).ok().unwrap().list_entries();
    let uppercase = entries
      .iter()
      .filter(|entry| entry.chars().any(|c| c.is_ascii_uppercase()))
      .count();
    let no_extension = entries
      .iter()
      .filter(|entry| Path::new(entry.as_str()).extension().is_none())
      .count();
    let cosmetic = entries
      .iter()
      .filter(|entry| is_cosmetic(&entry_key(entry)))
      .count();
    println!(
      "{map}: {} entries, {uppercase} with uppercase, {no_extension} without extension, {cosmetic} cosmetic",
      entries.len()
    );

    let started = std::time::Instant::now();
    let packed = match build_overlay(
      &original,
      (&[], &[]),
      Path::new(""),
      work.path(),
      MAX_SKIN_BYTES,
    ) {
      Ok(packed) => packed,
      Err(BuildError::Refused(reason)) => panic!("refused: {reason:?}"),
      Err(BuildError::Failed(error)) => panic!("failed: {error}"),
    };
    println!(
      "{map}: built and verified in {:.1}s, {} bytes from {} bytes",
      started.elapsed().as_secs_f64(),
      std::fs::metadata(&packed).unwrap().len(),
      std::fs::metadata(&original).unwrap().len()
    );
    assert_eq!(
      open(&packed).ok().unwrap().list_entries().len(),
      entries.len()
    );
  }

  #[test]
  #[ignore = "reads the installed game"]
  fn real_start_vpk_round_trips_byte_identical() {
    round_trip("start.vpk");
  }

  /// About 1 GB of memory at its peak: run it alone.
  #[test]
  #[ignore = "reads the installed game"]
  fn real_dl_hideout_vpk_round_trips_byte_identical() {
    round_trip("dl_hideout.vpk");
  }
}

//! Builds a map overlay: an original map VPK repacked with identical entries,
//! plus the cosmetic files of friends' skins.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use source2_model::vpk_extract::VpkArchive;

use super::SquadsOverlayRefusal;
use crate::errors::Error;

/// Only what draws a hero goes in; never sounds, scripts or the rest of panorama.
const COSMETIC_PREFIXES: [&str; 4] = [
  "models/",
  "materials/",
  "particles/",
  "panorama/images/heroes/",
];

/// `pack_directory` holds the whole archive in memory twice while writing it,
/// next to a running game. The `tooLarge` refusal text names this cap.
const MAX_SKIN_BYTES: u64 = 384 << 20;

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
pub(super) fn build_overlay(
  original: &Path,
  skins: &[PathBuf],
  work: &Path,
) -> Result<PathBuf, BuildError> {
  let map = open(original)?;
  let map_entries = map.list_entries();
  let map_keys: HashSet<String> = map_entries.iter().map(|path| entry_key(path)).collect();

  // Every skin is checked from its directory before anything is unpacked.
  let mut skin_keys = HashSet::new();
  let mut skin_bytes = 0u64;
  let mut selections = Vec::new();
  for skin in skins {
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
  if skin_bytes > MAX_SKIN_BYTES {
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

  let output = work.join("overlay.vpk");
  let packed_count = vpkmanager::pack_directory(&tree, &output)
    .map_err(|error| failed(format!("Could not pack the overlay: {error}")))?;
  if packed_count != map_entries.len() + skin_keys.len() {
    return Err(failed(format!(
      "Packed {packed_count} files, expected {}",
      map_entries.len() + skin_keys.len()
    )));
  }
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

  /// Reads the installed game's start.vpk; writes only to a temp folder.
  #[test]
  #[ignore = "reads the installed game"]
  fn real_start_vpk_round_trips_byte_identical() {
    let original = Path::new(
      r"C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel\maps\start.vpk",
    );
    let work = tempfile::tempdir().unwrap();
    let copy = work.path().join("original.vpk");
    std::fs::copy(original, &copy).unwrap();
    let entries = open(&copy).ok().unwrap().list_entries();
    let uppercase = entries
      .iter()
      .filter(|entry| entry.chars().any(|c| c.is_ascii_uppercase()))
      .count();
    let no_extension = entries
      .iter()
      .filter(|entry| Path::new(entry.as_str()).extension().is_none())
      .count();
    println!(
      "start.vpk: {} entries, {uppercase} with uppercase, {no_extension} without extension",
      entries.len()
    );

    let packed = match build_overlay(&copy, &[], work.path()) {
      Ok(packed) => packed,
      Err(BuildError::Refused(reason)) => panic!("refused: {reason:?}"),
      Err(BuildError::Failed(error)) => panic!("failed: {error}"),
    };
    assert_eq!(
      open(&packed).ok().unwrap().list_entries().len(),
      entries.len()
    );
  }
}

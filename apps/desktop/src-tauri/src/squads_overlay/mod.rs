//! Squads hot swap: friends' skins the running game picks up on its next match.
//!
//! The game opens map VPKs by name on every world load and searches the mounted
//! addons folder before `citadel/maps`, so `<profile addons>/maps/start.vpk`
//! holding the original map plus skin files applies the skins without a
//! restart. Addon paks, by contrast, are only read at startup.
//!
//! These commands run while the game runs, so they bypass the game guard; path
//! confinement is their protection. They take no path from the webview, and
//! only ever write or delete `<addons>[/profile_*]/maps/start.vpk` and its
//! temp file. Deletion is further limited to paths in the record DMM keeps in
//! its app data folder.
//!
//! shortcut: a friend restoring or removing a skin mid-session waits until the
//! game closes. Their old pak was mounted at launch and cannot be unmounted;
//! hiding it would need the vanilla files backfilled from pak01 into the overlay.
//!
//! shortcut: a hero whose previous skin pak was mounted at launch can show a mix
//! of both skins when the new skin does not ship every path the old one did.
//! Backfill the old skin's extra paths from pak01 if this shows up in practice.

mod build;

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::SystemTime;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::Manager;
use ts_rs::TS;

use crate::app_runtime::AppHandle;
use crate::commands::mod_interchange::format::sha256_file;
use crate::commands::state::MANAGER;
use crate::errors::Error;
use crate::mod_manager::ModManager;
use crate::mod_manager::file_tree::is_plain_vpk_name;
use crate::mod_manager::shard::ProfileBase;
use crate::mod_manager::vpk_manifest::ProfileVpkManifest;
use build::BuildError;

const RECORD_FILE: &str = "squads-overlay.json";
const OVERLAY_DIR: &str = "maps";
/// Not a `.vpk` name, so the addons watcher only sees the final rename.
const TEMP_FILE: &str = ".dmm-squads-overlay.tmp";
/// Beside the record, outside the game folder: builds unpack there.
const WORK_DIR: &str = "squads-overlay-work";
const WORK_PREFIX: &str = "build-";
/// Bump when the build changes, so existing overlays are rebuilt.
const BUILD_VERSION: u32 = 1;

/// One overlay operation at a time: the reception poll, launch and the
/// settings toggle can all reach these files.
static OVERLAY_LOCK: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub enum SquadsOverlayMap {
  // shortcut: start.vpk only, so skins apply from the next match but not in the
  // hideout. dl_hideout.vpk is 306 MB and pack_directory builds archives in
  // memory; add it once packing streams to disk.
  Start,
}

impl SquadsOverlayMap {
  fn file_name(self) -> &'static str {
    match self {
      Self::Start => "start.vpk",
    }
  }
}

/// A skin to show: an installed or downloaded mod of the active profile.
#[derive(Debug, Clone, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SquadsOverlaySkin {
  pub mod_id: String,
  /// For a downloaded mod with several VPKs, the file-tree names to use, as
  /// `install_mod` would select them. Empty uses all. Ignored once installed.
  #[serde(default)]
  pub vpk_names: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(
  tag = "kind",
  rename_all = "camelCase",
  rename_all_fields = "camelCase"
)]
pub enum SquadsOverlayRefusal {
  /// A skin file has the same path as a file of the map.
  MapOverlap {
    path: String,
  },
  /// Two skin VPKs ship the same file.
  SkinCollision {
    path: String,
  },
  /// The mod's VPKs are not in the profile folder: neither installed nor
  /// placed there by a download.
  MissingSkin {
    mod_id: String,
  },
  /// The game's map changed while the overlay was built.
  OriginalChanged,
  /// A file DMM did not write is where the overlay goes; it is left alone.
  ForeignFile,
  /// The game did not mount the default profile or a `profile_*` folder.
  UnsupportedProfile,
  GameNotRunning,
  TooLarge,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum SquadsOverlayOutcome {
  Applied,
  Unchanged,
  /// The game holds the file open; retry later (start.vpk is free in the hideout).
  Deferred,
  Refused {
    reason: SquadsOverlayRefusal,
  },
  Removed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SquadsOverlayStatus {
  pub installed: bool,
  /// An installed overlay was built from a map the game no longer ships.
  pub stale: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BuiltOverlay {
  original_sha256: String,
  fingerprint: String,
  size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CachedHash {
  size: u64,
  modified: SystemTime,
  sha256: String,
}

/// Every overlay path DMM has written. A path stays after its file is removed
/// (`None`), so an overlay brought back by an addons backup restore is still
/// swept.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Record {
  overlays: BTreeMap<PathBuf, Option<BuiltOverlay>>,
  /// Skin VPK hashes, reused while size and modification time match, so the
  /// reception poll does not rehash every skin each minute.
  skin_hashes: BTreeMap<PathBuf, CachedHash>,
  /// The fingerprint of the last build that was refused (`Ok`) or failed
  /// (`Err`), so the reception poll does not redo it until a skin or the map
  /// changes. Cleared by every removal.
  #[serde(default)]
  failed_build: Option<(String, Result<SquadsOverlayRefusal, String>)>,
}

impl Record {
  fn load(path: &Path) -> Result<Self, Error> {
    match fs::read(path) {
      Ok(bytes) => serde_json::from_slice(&bytes).map_err(|error| {
        Error::InvalidInput(format!(
          "The Squads hot swap record {} is unreadable ({error}). With the game closed, \
           delete start.vpk from the maps folders in the game's addons folders, then delete \
           this file.",
          path.display()
        ))
      }),
      Err(error) if error.kind() == ErrorKind::NotFound => Ok(Self::default()),
      Err(error) => Err(error.into()),
    }
  }

  fn save(&self, path: &Path) -> Result<(), Error> {
    let parent = path
      .parent()
      .ok_or_else(|| Error::InvalidInput(format!("{} has no folder", path.display())))?;
    fs::create_dir_all(parent)?;
    let mut temp = tempfile::NamedTempFile::new_in(parent)?;
    let bytes = serde_json::to_vec_pretty(self)
      .map_err(|error| Error::InvalidInput(format!("Could not encode the record: {error}")))?;
    temp.write_all(&bytes)?;
    temp.as_file().sync_all()?;
    temp.persist(path).map_err(|error| error.error)?;
    Ok(())
  }

  fn skin_sha256(&mut self, path: &Path) -> Result<String, Error> {
    let metadata = fs::metadata(path)?;
    let (size, modified) = (metadata.len(), metadata.modified()?);
    if let Some(cached) = self.skin_hashes.get(path)
      && cached.size == size
      && cached.modified == modified
    {
      return Ok(cached.sha256.clone());
    }
    let sha256 = sha256_file(path)?;
    self.skin_hashes.insert(
      path.to_path_buf(),
      CachedHash {
        size,
        modified,
        sha256: sha256.clone(),
      },
    );
    Ok(sha256)
  }
}

fn is_profile_folder(name: &str) -> bool {
  name.strip_prefix("profile_").is_some_and(|rest| {
    !rest.is_empty()
      && rest
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
  })
}

fn addons_dir(game_path: &Path) -> PathBuf {
  game_path.join("game").join("citadel").join("addons")
}

/// The profile folder the game mounted, from the `citadel/addons*` lines DMM
/// wrote to gameinfo.gi: `Some(None)` for the default profile. Server layers
/// come first and are skipped.
fn mounted_profile(marker_paths: &[String]) -> Option<Option<String>> {
  marker_paths.iter().find_map(|path| {
    let rest = path.strip_prefix("citadel/addons")?;
    if rest.is_empty() {
      return Some(None);
    }
    let folder = rest.strip_prefix('/')?;
    is_profile_folder(folder).then(|| Some(folder.to_string()))
  })
}

/// The only place an overlay is ever written.
fn overlay_path(game_path: &Path, profile: Option<&str>, map: SquadsOverlayMap) -> Option<PathBuf> {
  let base = match profile {
    None => addons_dir(game_path),
    Some(folder) if is_profile_folder(folder) => addons_dir(game_path).join(folder),
    Some(_) => return None,
  };
  Some(base.join(OVERLAY_DIR).join(map.file_name()))
}

/// Whether `path` is exactly an overlay path of some profile of `game_path`.
fn is_overlay_path(game_path: &Path, path: &Path) -> bool {
  let map = SquadsOverlayMap::Start;
  let profiled = path
    .parent()
    .and_then(Path::parent)
    .and_then(Path::file_name)
    .and_then(|name| name.to_str())
    .and_then(|name| overlay_path(game_path, Some(name), map));
  overlay_path(game_path, None, map).as_deref() == Some(path) || profiled.as_deref() == Some(path)
}

fn is_symlink(path: &Path) -> bool {
  fs::symlink_metadata(path).is_ok_and(|metadata| metadata.file_type().is_symlink())
}

/// Whether the game holds `path` open: an exclusive open fails with a sharing
/// violation. A missing file is free.
fn in_use(path: &Path) -> Result<bool, Error> {
  #[cfg(windows)]
  {
    use std::os::windows::fs::OpenOptionsExt;
    const ERROR_SHARING_VIOLATION: i32 = 32;
    const ERROR_LOCK_VIOLATION: i32 = 33;
    match fs::OpenOptions::new().read(true).share_mode(0).open(path) {
      Ok(_) => Ok(false),
      Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
      Err(error)
        if matches!(
          error.raw_os_error(),
          Some(ERROR_SHARING_VIOLATION | ERROR_LOCK_VIOLATION)
        ) =>
      {
        Ok(true)
      }
      Err(error) => Err(error.into()),
    }
  }
  // shortcut: only Windows is probed; elsewhere replacing an open file is safe
  // for the reader, but the game may keep reading the old inode.
  #[cfg(not(windows))]
  {
    let _ = path;
    Ok(false)
  }
}

enum Removal {
  Removed,
  Absent,
  InUse,
}

fn remove_overlay(game_path: &Path, path: &Path) -> Result<Removal, Error> {
  let Some(dir) = path.parent().filter(|_| is_overlay_path(game_path, path)) else {
    log::warn!("Squads overlay record names a path outside the overlay folders; leaving it");
    return Ok(Removal::Absent);
  };
  if is_symlink(dir) || is_symlink(path) {
    log::warn!(
      "Squads overlay folder {} is a link; leaving it",
      dir.display()
    );
    return Ok(Removal::Absent);
  }
  if in_use(path)? {
    return Ok(Removal::InUse);
  }
  let removal = match fs::remove_file(path) {
    Ok(()) => Removal::Removed,
    Err(error) if error.kind() == ErrorKind::NotFound => Removal::Absent,
    Err(_) if in_use(path)? => return Ok(Removal::InUse),
    Err(error) => return Err(error.into()),
  };
  let _ = fs::remove_file(dir.join(TEMP_FILE));
  // Leaves the folder alone unless it is empty.
  let _ = fs::remove_dir(dir);
  Ok(removal)
}

/// Copies `built` over `destination` through a temp file in the same folder.
/// Returns false when the game opened the destination in the meantime.
fn install(built: &Path, destination: &Path) -> Result<bool, Error> {
  let dir = destination
    .parent()
    .ok_or_else(|| Error::InvalidInput(format!("{} has no folder", destination.display())))?;
  if is_symlink(dir) {
    return Err(Error::UnauthorizedPath(dir.display().to_string()));
  }
  fs::create_dir_all(dir)?;
  let temp = dir.join(TEMP_FILE);
  fs::copy(built, &temp)?;
  // The game may have opened the file since the first probe, and a rename
  // succeeds over a reader that shares delete access.
  match in_use(destination) {
    Ok(false) => {}
    busy => {
      let _ = fs::remove_file(&temp);
      return busy.map(|_| false);
    }
  }
  match fs::rename(&temp, destination) {
    Ok(()) => Ok(true),
    Err(error) => {
      let _ = fs::remove_file(&temp);
      if in_use(destination)? {
        Ok(false)
      } else {
        Err(error.into())
      }
    }
  }
}

/// The VPKs of each skin, as `install_mod` would mount them.
fn resolve_skins(
  addons: &Path,
  skins: &[SquadsOverlaySkin],
) -> Result<Result<Vec<PathBuf>, SquadsOverlayRefusal>, Error> {
  let base = ProfileBase::new(addons.to_path_buf())?;
  let manifest = ProfileVpkManifest::load(addons)?;
  let mut resolved = Vec::new();
  for skin in skins {
    ModManager::ensure_safe_mod_id(&skin.mod_id)?;
    if let Some(name) = skin.vpk_names.iter().find(|name| !is_plain_vpk_name(name)) {
      return Err(Error::InvalidInput(format!("Invalid VPK name: {name}")));
    }
    let paths = match manifest.mods.get(&skin.mod_id) {
      Some(entry) if entry.enabled => entry.file_paths(&base),
      _ => downloaded_vpks(addons, skin)?,
    };
    if paths.is_empty() || !paths.iter().all(|path| path.is_file()) {
      return Ok(Err(SquadsOverlayRefusal::MissingSkin {
        mod_id: skin.mod_id.clone(),
      }));
    }
    resolved.extend(paths);
  }
  resolved.sort();
  resolved.dedup();
  Ok(Ok(resolved))
}

/// A downloaded, not yet installed mod's `<mod id>_<name>.vpk` files. Names
/// come from listing the folder; `vpk_names` only filters them.
///
/// shortcut: a download whose archive holds several VPKs keeps them in the mod
/// store until install picks one, so such a skin is `MissingSkin` and waits
/// until the game closes. Showing it would mean resolving the file-tree paths
/// in the store's `extracted` folder here, without taking paths from the webview.
fn downloaded_vpks(addons: &Path, skin: &SquadsOverlaySkin) -> Result<Vec<PathBuf>, Error> {
  let prefix = format!("{}_", skin.mod_id);
  let mut paths = Vec::new();
  for entry in fs::read_dir(addons)? {
    let entry = entry?;
    let name = entry.file_name();
    let Some(name) = name.to_str() else { continue };
    let Some(original) = name.strip_prefix(&prefix) else {
      continue;
    };
    let wanted = skin.vpk_names.is_empty() || skin.vpk_names.iter().any(|n| n == original);
    if wanted && name.to_ascii_lowercase().ends_with(".vpk") && entry.file_type()?.is_file() {
      paths.push(entry.path());
    }
  }
  if !skin.vpk_names.is_empty() && paths.len() != skin.vpk_names.len() {
    return Ok(Vec::new());
  }
  Ok(paths)
}

fn fingerprint(
  record: &mut Record,
  map: SquadsOverlayMap,
  original_sha256: &str,
  skins: &[PathBuf],
) -> Result<String, Error> {
  let mut hasher = Sha256::new();
  hasher.update(format!("{BUILD_VERSION}\n{map:?}\n{original_sha256}\n"));
  let mut hashes = BTreeSet::new();
  for skin in skins {
    hashes.insert(record.skin_sha256(skin)?);
  }
  for hash in hashes {
    hasher.update(format!("{hash}\n"));
  }
  Ok(format!("{:x}", hasher.finalize()))
}

fn original_map(game_path: &Path, map: SquadsOverlayMap) -> PathBuf {
  game_path
    .join("game")
    .join("citadel")
    .join("maps")
    .join(map.file_name())
}

fn lock() -> std::sync::MutexGuard<'static, ()> {
  OVERLAY_LOCK
    .lock()
    .unwrap_or_else(std::sync::PoisonError::into_inner)
}

fn work_root(record_path: &Path) -> PathBuf {
  record_path.with_file_name(WORK_DIR)
}

/// Deletes build folders a crash left behind. Callers hold the lock, so no
/// build is running.
fn sweep_work(record_path: &Path) {
  let Ok(entries) = fs::read_dir(work_root(record_path)) else {
    return;
  };
  for entry in entries.flatten() {
    if entry.file_name().to_string_lossy().starts_with(WORK_PREFIX)
      && let Err(error) = fs::remove_dir_all(entry.path())
    {
      log::warn!("Could not delete an old Squads overlay build folder: {error}");
    }
  }
}

/// Builds the overlay of `profile` for exactly `skins`, removing overlays
/// left in other profiles or built from an older map.
fn apply(
  game_path: &Path,
  record_path: &Path,
  profile: Option<&str>,
  map: SquadsOverlayMap,
  skins: &[SquadsOverlaySkin],
) -> Result<SquadsOverlayOutcome, Error> {
  let _lock = lock();
  if skins.is_empty() {
    return remove_all_locked(game_path, record_path);
  }
  let Some(destination) = overlay_path(game_path, profile, map) else {
    return Ok(SquadsOverlayOutcome::Refused {
      reason: SquadsOverlayRefusal::UnsupportedProfile,
    });
  };
  let mut record = Record::load(record_path)?;
  let loaded = record.clone();
  sweep_work(record_path);
  let outcome = apply_with_record(
    game_path,
    &mut record,
    record_path,
    &destination,
    map,
    skins,
  );
  record.skin_hashes.retain(|path, _| path.is_file());
  if record != loaded {
    record.save(record_path)?;
  }
  outcome
}

fn apply_with_record(
  game_path: &Path,
  record: &mut Record,
  record_path: &Path,
  destination: &Path,
  map: SquadsOverlayMap,
  skins: &[SquadsOverlaySkin],
) -> Result<SquadsOverlayOutcome, Error> {
  // Built from a copy outside the game folder; the original is hashed again
  // before install to catch a game update during the build.
  let root = work_root(record_path);
  fs::create_dir_all(&root)?;
  let work = tempfile::Builder::new()
    .prefix(WORK_PREFIX)
    .tempdir_in(&root)?;
  let original = original_map(game_path, map);
  let copy = work.path().join("original.vpk");
  fs::copy(&original, &copy)?;
  let original_sha256 = sha256_file(&copy)?;
  let leftovers: Vec<PathBuf> = record
    .overlays
    .iter()
    .filter(|(path, built)| {
      path.as_path() != destination
        || built
          .as_ref()
          .is_some_and(|built| built.original_sha256 != original_sha256)
    })
    .filter(|(path, _)| path.exists())
    .map(|(path, _)| path.clone())
    .collect();
  for path in leftovers {
    match remove_overlay(game_path, &path)? {
      Removal::InUse => log::warn!(
        "Squads overlay {} is in use; removing it later",
        path.display()
      ),
      Removal::Removed | Removal::Absent => {
        record.overlays.insert(path, None);
      }
    }
  }
  // Recorded paths are DMM's; anything else there is the user's, and every
  // later sweep would delete it once overwritten.
  if !record.overlays.contains_key(destination) && fs::symlink_metadata(destination).is_ok() {
    return Ok(SquadsOverlayOutcome::Refused {
      reason: SquadsOverlayRefusal::ForeignFile,
    });
  }

  let addons = destination
    .parent()
    .and_then(Path::parent)
    .ok_or_else(|| Error::InvalidInput("Overlay path has no profile folder".into()))?;
  let skins = match resolve_skins(addons, skins)? {
    Ok(skins) => skins,
    Err(reason) => return Ok(SquadsOverlayOutcome::Refused { reason }),
  };
  let fingerprint = fingerprint(record, map, &original_sha256, &skins)?;
  if let Some(Some(built)) = record.overlays.get(destination)
    && built.fingerprint == fingerprint
    && fs::metadata(destination).is_ok_and(|metadata| metadata.len() == built.size)
  {
    return Ok(SquadsOverlayOutcome::Unchanged);
  }
  if let Some((failed_for, result)) = &record.failed_build
    && *failed_for == fingerprint
  {
    return match result {
      Ok(reason) => Ok(SquadsOverlayOutcome::Refused {
        reason: reason.clone(),
      }),
      Err(message) => Err(Error::InvalidInput(message.clone())),
    };
  }
  if in_use(destination)? {
    return Ok(SquadsOverlayOutcome::Deferred);
  }

  let built = match build::build_overlay(&copy, &skins, work.path()) {
    Ok(built) => built,
    Err(BuildError::Refused(reason)) => {
      record.failed_build = Some((fingerprint, Ok(reason.clone())));
      return Ok(SquadsOverlayOutcome::Refused { reason });
    }
    Err(BuildError::Failed(error)) => {
      record.failed_build = Some((fingerprint, Err(error.to_string())));
      return Err(error);
    }
  };
  if sha256_file(&original)? != original_sha256 {
    return Ok(SquadsOverlayOutcome::Refused {
      reason: SquadsOverlayRefusal::OriginalChanged,
    });
  }
  // Recorded before the file exists, so a crash mid-install still leaves a
  // path the next sweep removes.
  record.overlays.insert(destination.to_path_buf(), None);
  record.save(record_path)?;
  if !install(&built, destination)? {
    return Ok(SquadsOverlayOutcome::Deferred);
  }
  record.overlays.insert(
    destination.to_path_buf(),
    Some(BuiltOverlay {
      original_sha256,
      fingerprint,
      size: fs::metadata(&built)?.len(),
    }),
  );
  record.failed_build = None;
  log::info!("Squads overlay written for {} skins", skins.len());
  Ok(SquadsOverlayOutcome::Applied)
}

fn remove_all(game_path: &Path, record_path: &Path) -> Result<SquadsOverlayOutcome, Error> {
  let _lock = lock();
  remove_all_locked(game_path, record_path)
}

fn remove_all_locked(game_path: &Path, record_path: &Path) -> Result<SquadsOverlayOutcome, Error> {
  let mut record = Record::load(record_path)?;
  let loaded = record.clone();
  let (mut removed, mut deferred) = (false, false);
  let mut first_error = None;
  let paths: Vec<PathBuf> = record.overlays.keys().cloned().collect();
  for path in paths {
    match remove_overlay(game_path, &path) {
      Ok(Removal::InUse) => deferred = true,
      Ok(Removal::Removed) => {
        removed = true;
        record.overlays.insert(path, None);
      }
      Ok(Removal::Absent) => {
        record.overlays.insert(path, None);
      }
      Err(error) => {
        log::warn!(
          "Could not remove Squads overlay {}: {error}",
          path.display()
        );
        first_error.get_or_insert(error);
      }
    }
  }
  record.failed_build = None;
  sweep_work(record_path);
  if record != loaded {
    record.save(record_path)?;
  }
  if let Some(error) = first_error {
    return Err(error);
  }
  Ok(if deferred {
    SquadsOverlayOutcome::Deferred
  } else if removed {
    SquadsOverlayOutcome::Removed
  } else {
    SquadsOverlayOutcome::Unchanged
  })
}

fn status(
  game_path: &Path,
  record_path: &Path,
  map: SquadsOverlayMap,
) -> Result<SquadsOverlayStatus, Error> {
  let _lock = lock();
  let record = Record::load(record_path)?;
  let installed: Vec<Option<&BuiltOverlay>> = record
    .overlays
    .iter()
    .filter(|(path, _)| path.is_file())
    .map(|(_, built)| built.as_ref())
    .collect();
  let stale = if installed.is_empty() {
    false
  } else {
    let current = sha256_file(&original_map(game_path, map))?;
    installed
      .iter()
      .any(|built| built.is_none_or(|built| built.original_sha256 != current))
  };
  Ok(SquadsOverlayStatus {
    installed: !installed.is_empty(),
    stale,
  })
}

fn record_path(app: &AppHandle) -> Result<PathBuf, Error> {
  Ok(app.path().app_data_dir()?.join(RECORD_FILE))
}

async fn blocking<T: Send + 'static>(
  task: impl FnOnce() -> Result<T, Error> + Send + 'static,
) -> Result<T, Error> {
  tauri::async_runtime::spawn_blocking(task)
    .await
    .map_err(|error| Error::BackgroundTaskFailed(format!("Squads overlay task failed: {error}")))?
}

/// Rebuilds the active profile's overlay for exactly `skins` (one per hero).
/// An empty list removes it.
#[tauri::command]
pub async fn apply_squads_overlay(
  app: AppHandle,
  map: SquadsOverlayMap,
  skins: Vec<SquadsOverlaySkin>,
) -> Result<SquadsOverlayOutcome, Error> {
  let record = record_path(&app)?;
  if skins.is_empty() {
    let game_path = crate::commands::state::game_path()?;
    return blocking(move || remove_all(&game_path, &record)).await;
  }
  let (game_path, running, markers) = {
    let mut manager = MANAGER
      .lock()
      .map_err(|_| Error::BackgroundTaskFailed("Mod manager lock poisoned".into()))?;
    let game_path = manager
      .get_steam_manager()
      .get_game_path()
      .cloned()
      .ok_or(Error::GamePathNotSet)?;
    let running = manager.is_game_running()?;
    let markers = manager
      .get_config_manager()
      .marker_addons_paths(&game_path)?;
    (game_path, running, markers)
  };
  if !running {
    return Ok(SquadsOverlayOutcome::Refused {
      reason: SquadsOverlayRefusal::GameNotRunning,
    });
  }
  let Some(profile) = mounted_profile(&markers) else {
    return Ok(SquadsOverlayOutcome::Refused {
      reason: SquadsOverlayRefusal::UnsupportedProfile,
    });
  };
  blocking(move || apply(&game_path, &record, profile.as_deref(), map, &skins)).await
}

/// Removes every overlay DMM wrote, in any profile. Run it when the feature is
/// turned off, the game closes, the profile changes, the player leaves Squads,
/// and at startup.
#[tauri::command]
pub async fn remove_squads_overlays(app: AppHandle) -> Result<SquadsOverlayOutcome, Error> {
  let record = record_path(&app)?;
  let game_path = crate::commands::state::game_path()?;
  blocking(move || remove_all(&game_path, &record)).await
}

#[tauri::command]
pub async fn get_squads_overlay_status(
  app: AppHandle,
  map: SquadsOverlayMap,
) -> Result<SquadsOverlayStatus, Error> {
  let record = record_path(&app)?;
  let game_path = crate::commands::state::game_path()?;
  blocking(move || status(&game_path, &record, map)).await
}

/// Overlays are for the session they were built in: none may reach a new
/// launch, modded or vanilla. One the game still holds open means the game is
/// already running, so the launch only focuses it.
pub(crate) async fn remove_before_launch(app: &AppHandle) -> Result<(), Error> {
  let record = record_path(app)?;
  let Ok(game_path) = crate::commands::state::game_path() else {
    return Ok(());
  };
  match blocking(move || remove_all(&game_path, &record)).await? {
    SquadsOverlayOutcome::Deferred => {
      log::warn!("A Squads overlay is in use by the game and stays until it closes");
    }
    SquadsOverlayOutcome::Removed => log::info!("Removed Squads overlays before launch"),
    _ => {}
  }
  Ok(())
}

#[cfg(test)]
mod tests;

import {
  applyDownloadTimeSelection,
  previousInstallSelection,
  requiresFileSelection,
} from "@/lib/mods/mod-variants";
import { readModFileTree } from "@/lib/mods/read-mod-file-tree";
import { type LocalMod, type ModFileTree, ModStatus } from "@/types/mods";
import type { VpkManifest } from "@/types/profiles";

/** `silentFileTree` for a mod whose tree is stored. */
export const storedSilentTree = (
  mod: Pick<
    LocalMod,
    | "remoteId"
    | "installedVpks"
    | "installedFileTree"
    | "downloads"
    | "selectedDownloads"
    | "activeVariantArchive"
  >,
  tree: ModFileTree,
  manifest?: VpkManifest,
): ModFileTree | null =>
  requiresFileSelection(tree)
    ? (previousInstallSelection(mod, manifest) ??
      applyDownloadTimeSelection(mod, tree))
    : tree;

/**
 * The file tree to install the user's own mod with, or null when installing it
 * would need the user to pick files. It reuses the earlier choices a normal
 * install does. Old downloads have no stored tree, so theirs is read from disk.
 */
export const silentFileTree = async (
  mod: LocalMod,
  manifest?: VpkManifest,
): Promise<ModFileTree | null> => {
  if (mod.installedFileTree) {
    return storedSilentTree(mod, mod.installedFileTree, manifest);
  }
  const tree = await readModFileTree(mod);
  return tree.has_multiple_files ? applyDownloadTimeSelection(mod, tree) : tree;
};

/** Installed mods outside `active` that need one of its members to work. */
export const dependentsOf = (
  active: readonly LocalMod[],
  mods: readonly LocalMod[],
): LocalMod[] => {
  const ids = new Set(active.map((mod) => mod.remoteId));
  return mods.filter(
    (mod) =>
      mod.status === ModStatus.Installed &&
      !ids.has(mod.remoteId) &&
      (mod.dependencies ?? []).some(
        (dependency) =>
          dependency.level !== "recommended" &&
          !dependency.mustBeDisabled &&
          !!dependency.remoteId &&
          ids.has(dependency.remoteId),
      ),
  );
};

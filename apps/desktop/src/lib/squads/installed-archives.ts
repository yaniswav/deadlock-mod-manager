import type { LocalMod, ModFile } from "@/types/mods";

// Mirrors `slug` and `variant_vpk_name` in src-tauri/src/mod_manager/file_tree.rs:
// a VPK name that collided on install becomes `pak01-<archive stem slug>[-folders][-N]_dir.vpk`.
const QUALIFIER_MAX_CHARS = 48;
const VPK_ENDINGS = ["_dir.vpk", ".vpk"];

const slug = (text: string): string => {
  let out = "";
  for (const char of text) {
    if (/[\p{Alphabetic}\p{N}]/u.test(char)) out += char.toLowerCase();
    else if (out.length > 0 && !out.endsWith("-")) out += "-";
  }
  return [...out].slice(0, QUALIFIER_MAX_CHARS).join("").replace(/-+$/, "");
};

const archiveStem = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
};

/**
 * The one archive whose slug the name carries; null when none or several do.
 * Folder names follow the archive's slug, so a name carrying two slugs can come
 * from either archive.
 */
const archiveFromQualifier = (
  vpkName: string,
  archives: ReadonlyMap<string, string>,
): string | null => {
  const ending = VPK_ENDINGS.find((suffix) => vpkName.endsWith(suffix));
  if (!ending) return null;
  const body = `${vpkName.slice(0, -ending.length)}-`;
  const candidates = [...archives].filter(
    ([, archiveSlug]) =>
      archiveSlug.length > 0 && body.includes(`-${archiveSlug}-`),
  );
  return candidates.length === 1 ? candidates[0][0] : null;
};

/** Each tree file name with its archive; null for a name two archives share. */
const treeArchives = (
  files: readonly ModFile[],
  listed: ReadonlySet<string>,
): Map<string, string | null> => {
  const archives = new Map<string, string | null>();
  for (const file of files) {
    if (!listed.has(file.archive_name)) continue;
    const name = file.name.toLowerCase();
    const known = archives.get(name);
    archives.set(
      name,
      known === undefined || known === file.archive_name
        ? file.archive_name
        : null,
    );
  }
  return archives;
};

/**
 * The catalog archives a multi-file mod really has installed, read from its
 * installed VPK names (the profile manifest's `originalVpkNames`, else its file
 * tree). Null unless every installed VPK traces back to exactly one listed
 * archive: a guess could publish the wrong variant.
 */
export const installedArchives = (
  mod: Pick<LocalMod, "downloads" | "installedFileTree">,
  originalVpkNames: readonly string[] | undefined,
): string[] | null => {
  const downloads = mod.downloads ?? [];
  if (downloads.length < 2) return null;
  const listed = new Set(downloads.map((download) => download.name));
  const treeFiles = mod.installedFileTree?.files ?? [];
  const names =
    originalVpkNames && originalVpkNames.length > 0
      ? originalVpkNames
      : treeFiles.filter((file) => file.is_selected).map((file) => file.name);
  if (names.length === 0) return null;

  const treeArchive = treeArchives(treeFiles, listed);
  const archiveSlugs = new Map(
    downloads.map((download) => [
      download.name,
      slug(archiveStem(download.name)),
    ]),
  );
  const found = new Set<string>();
  for (const name of names) {
    const lower = name.toLowerCase();
    const fromTree = treeArchive.get(lower);
    const archive =
      fromTree === undefined
        ? archiveFromQualifier(lower, archiveSlugs)
        : fromTree;
    if (archive === null) return null;
    found.add(archive);
  }
  return [...found].sort();
};

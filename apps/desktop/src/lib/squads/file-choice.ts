import type { LoadoutMod } from "@deadlock-mods/shared";

/** A friend skin whose files could not be picked, with the file selections already tried this session. */
export type FileChoice = { name: string; tried: ReadonlySet<string> };

const selectionKey = (selectedFiles: readonly string[] = []) =>
  [...selectedFiles].sort().join("\n");

/** Each selection gets one try a session, so a new one the friend shares is tried again. */
export const awaitsFileChoice = (
  choice: FileChoice | undefined,
  selectedFiles: readonly string[] | undefined,
): boolean => choice?.tried.has(selectionKey(selectedFiles)) === true;

export const withTriedSelection = (
  choice: FileChoice | undefined,
  name: string,
  selectedFiles: readonly string[] | undefined,
): FileChoice => ({
  name,
  tried: new Set(choice?.tried).add(selectionKey(selectedFiles)),
});

/** Shared skins still waiting on a file choice; downloading one from its mod page settles it. */
export const skinsNeedingFileChoice = (
  mods: readonly LoadoutMod[],
  choices: ReadonlyMap<string, FileChoice>,
  inLibrary: ReadonlySet<string>,
): string[] =>
  mods
    .filter(
      (mod) =>
        !inLibrary.has(mod.remoteId) &&
        awaitsFileChoice(choices.get(mod.remoteId), mod.selectedFiles),
    )
    .map((mod) => mod.remoteId);

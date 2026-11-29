import {
  type Loadout,
  type LoadoutHero,
  type LoadoutMod,
  MAX_LOADOUT_BYTES,
  MAX_LOADOUT_HEROES,
  MAX_LOADOUT_MODS_PER_HERO,
  normalizeHero,
} from "@deadlock-mods/shared";
import { groupModsByHero, type HeroSelectableMod } from "@/lib/mods/hero-mods";
import { parseSubmissionSlug } from "@/lib/mods/submission-ref";
import { type LocalMod, type ModDownloadItem, ModStatus } from "@/types/mods";

const MAX_SELECTED_FILES = 20;
const MAX_FILE_NAME_LENGTH = 255;
const MAX_HERO_KEY_LENGTH = 64;

export type LoadoutSourceMod = HeroSelectableMod &
  Pick<LocalMod, "isAudio"> & {
    selectedDownloads?: ReadonlyArray<Pick<ModDownloadItem, "name">>;
  };

export type BuildLoadoutInput = {
  /** Mods enabled in the active profile. */
  mods: readonly LoadoutSourceMod[];
  /** Mods a friend placed here; they stay out of what this user publishes. */
  friendPlacedModIds: ReadonlySet<string>;
  /** The user's own skins a friend's skin took off; they still count as the user's choice. */
  displacedMods: readonly LoadoutSourceMod[];
  /** When not empty, only these heroes' skins are published. */
  mainHeroes: readonly string[];
};

export type BuildLoadoutResult = {
  loadout: Loadout;
  /** What the loadout limits cut off, by hero and by mod. */
  dropped: { heroes: number; mods: number };
};

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Only catalog mods can be downloaded by a friend; local imports and native sources cannot. */
const isCatalogMod = (remoteId: string): boolean => {
  const ref = parseSubmissionSlug(remoteId);
  return ref?.provider === "gamebanana" && ref.submissionType !== "wip";
};

const isValidHeroKey = (heroKey: string): boolean =>
  heroKey.length > 0 &&
  heroKey.length <= MAX_HERO_KEY_LENGTH &&
  heroKey === heroKey.trim();

const toLoadoutMod = (mod: LoadoutSourceMod): LoadoutMod => {
  const selectedFiles = [
    ...new Set(
      (mod.selectedDownloads ?? [])
        .map((download) => download.name)
        .filter(
          (name) => name.length > 0 && name.length <= MAX_FILE_NAME_LENGTH,
        ),
    ),
  ]
    .sort(compare)
    .slice(0, MAX_SELECTED_FILES);

  const loadoutMod: LoadoutMod = {
    remoteId: mod.remoteId,
    submissionType: mod.isAudio ? "sound" : "mod",
  };
  if (selectedFiles.length > 0) {
    loadoutMod.selectedFiles = selectedFiles;
  }
  return loadoutMod;
};

const sizeOf = (loadout: Loadout): number =>
  new TextEncoder().encode(JSON.stringify(loadout)).length;

const takeFirstMods = (
  heroes: readonly LoadoutHero[],
  count: number,
): LoadoutHero[] => {
  const kept: LoadoutHero[] = [];
  let left = count;
  for (const hero of heroes) {
    if (left <= 0) break;
    const mods = hero.mods.slice(0, left);
    left -= mods.length;
    kept.push({ heroKey: hero.heroKey, mods });
  }
  return kept;
};

const countMods = (heroes: readonly LoadoutHero[]): number =>
  heroes.reduce((total, hero) => total + hero.mods.length, 0);

const withHeroes = (heroes: LoadoutHero[]): Loadout => ({
  version: "1",
  heroes,
});

export function buildLoadout({
  mods,
  friendPlacedModIds,
  displacedMods,
  mainHeroes,
}: BuildLoadoutInput): BuildLoadoutResult {
  const shareable = [
    ...mods,
    ...displacedMods.map((mod) => ({ ...mod, status: ModStatus.Installed })),
  ].filter(
    (mod) =>
      isCatalogMod(mod.remoteId) && !friendPlacedModIds.has(mod.remoteId),
  );
  const groups = groupModsByHero(shareable, {
    includeExtras: false,
    hidden: new Set(),
  });

  const candidates: LoadoutHero[] = [...groups]
    .filter(
      ([heroKey]) => mainHeroes.length === 0 || mainHeroes.includes(heroKey),
    )
    .map(([heroKey, group]) => {
      const byId = new Map<string, LoadoutMod>();
      // Skins only: a friend's planner takes one mod per hero as that hero's skin.
      for (const mod of group.activeSkins) {
        byId.set(mod.remoteId, toLoadoutMod(mod));
      }
      return {
        heroKey,
        mods: [...byId.values()].sort((a, b) =>
          compare(a.remoteId, b.remoteId),
        ),
      };
    })
    .filter((hero) => hero.mods.length > 0)
    .sort((a, b) => compare(a.heroKey, b.heroKey));

  const capped = candidates
    .filter((hero) => isValidHeroKey(hero.heroKey))
    .slice(0, MAX_LOADOUT_HEROES)
    .map((hero) => ({
      heroKey: hero.heroKey,
      mods: hero.mods.slice(0, MAX_LOADOUT_MODS_PER_HERO),
    }));

  let heroes = capped;
  if (sizeOf(withHeroes(capped)) > MAX_LOADOUT_BYTES) {
    let fits = 0;
    let over = countMods(capped);
    while (over - fits > 1) {
      const middle = Math.floor((fits + over) / 2);
      if (
        sizeOf(withHeroes(takeFirstMods(capped, middle))) <= MAX_LOADOUT_BYTES
      ) {
        fits = middle;
      } else {
        over = middle;
      }
    }
    heroes = takeFirstMods(capped, fits);
  }

  return {
    loadout: withHeroes(heroes),
    dropped: {
      heroes: candidates.length - heroes.length,
      mods: countMods(candidates) - countMods(heroes),
    },
  };
}

/**
 * Heroes with a skin the user could share that the roster keeps out of what
 * is published. Only heroes the roster picker lists: a manual override to an
 * unknown hero would take a roster slot the picker cannot show.
 */
// shortcut: the hero and byte caps can hide a few heroes; count from the grouped mods if a library ever nears them.
export const heroesOutsideRoster = (input: BuildLoadoutInput): string[] =>
  input.mainHeroes.length === 0
    ? []
    : buildLoadout({ ...input, mainHeroes: [] })
        .loadout.heroes.map((hero) => hero.heroKey)
        .filter(
          (heroKey) =>
            normalizeHero(heroKey) === heroKey &&
            !input.mainHeroes.includes(heroKey),
        );

const sameFiles = (
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): boolean => {
  const left = a ?? [];
  const right = b ?? [];
  return (
    left.length === right.length &&
    left.every((name, index) => name === right[index])
  );
};

const sameMod = (a: LoadoutMod, b: LoadoutMod): boolean =>
  a.remoteId === b.remoteId &&
  a.submissionType === b.submissionType &&
  sameFiles(a.selectedFiles, b.selectedFiles);

/** Compares in order: buildLoadout always emits heroes, mods and files sorted. */
export function loadoutsEqual(a: Loadout, b: Loadout): boolean {
  return (
    a.version === b.version &&
    a.heroes.length === b.heroes.length &&
    a.heroes.every((hero, index) => {
      const other = b.heroes[index];
      return (
        hero.heroKey === other.heroKey &&
        hero.mods.length === other.mods.length &&
        hero.mods.every((mod, modIndex) => sameMod(mod, other.mods[modIndex]))
      );
    })
  );
}

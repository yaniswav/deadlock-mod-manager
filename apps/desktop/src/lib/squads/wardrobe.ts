import type { SquadsSkinSource } from "@/types/generated/SquadsSkinSource";
import type { LocalMod } from "@/types/mods";
import type { HotSwapStatus } from "./hot-swap";

/** What a wardrobe card shows of one of the user's skins. */
export type WardrobeSkin = Pick<
  LocalMod,
  "remoteId" | "name" | "author" | "images" | "thumbnailUrl" | "isNSFW"
>;

export type WardrobeHero = { hero: string; skinCount: number };

/**
 * Heroes with a skin to choose come first, so the rail opens on something to
 * do; the rest follow so a hero without skins can still say how to get one.
 */
export const wardrobeHeroes = (
  heroes: readonly string[],
  skinCounts: ReadonlyMap<string, number>,
): WardrobeHero[] => {
  const all = [...new Set([...heroes, ...skinCounts.keys()])]
    .map((hero) => ({ hero, skinCount: skinCounts.get(hero) ?? 0 }))
    .sort((a, b) => a.hero.localeCompare(b.hero));
  return [
    ...all.filter((entry) => entry.skinCount > 0),
    ...all.filter((entry) => entry.skinCount === 0),
  ];
};

type WardrobeAvailability = "ready" | "checking" | "unavailable";

export type WardrobeCard = {
  /** Null is the hero's default look. */
  remoteId: string | null;
  /** Worn since the game started. */
  now: boolean;
  /** What the hero wears from the next match. */
  selected: boolean;
  /** The pick that differs from what the game started with. */
  next: boolean;
  availability: WardrobeAvailability;
};

export type WardrobeHeroState = {
  cards: WardrobeCard[];
  /** A pick differs from what the game started with. */
  pending: boolean;
};

/**
 * The cards of one hero: the default look first, then each skin.
 * `sources` is undefined while the files are still being checked; until then
 * the installed skins stand in for the ones the game started with.
 * `pick` is undefined when the user has not picked anything for the hero.
 */
export const wardrobeHeroState = (
  skinIds: readonly string[],
  installedIds: readonly string[],
  sources: ReadonlyMap<string, SquadsSkinSource> | undefined,
  pick: string | null | undefined,
): WardrobeHeroState => {
  const mounted = sources
    ? skinIds.filter((id) => sources.get(id) === "mounted")
    : installedIds.filter((id) => skinIds.includes(id));
  const pending =
    pick !== undefined &&
    (pick === null
      ? mounted.length > 0
      : mounted.length !== 1 || mounted[0] !== pick);
  const card = (remoteId: string | null): WardrobeCard => {
    const now =
      remoteId === null ? mounted.length === 0 : mounted.includes(remoteId);
    const source = remoteId === null ? undefined : sources?.get(remoteId);
    return {
      remoteId,
      now,
      selected: pick === undefined ? now : remoteId === pick,
      next: pending && remoteId === pick,
      availability:
        remoteId === null
          ? "ready"
          : !sources
            ? "checking"
            : source === undefined || source === "unavailable"
              ? "unavailable"
              : "ready",
    };
  };
  return { cards: [null, ...skinIds].map(card), pending };
};

/**
 * What a pick does: with the game closed it goes on right away; while the game
 * runs it shows from the next match, or not at all with the option off.
 * The swap itself still refuses while the game runs, whatever the mode said.
 */
export type WardrobeMode = "now" | "nextMatch" | "view";

export const wardrobeMode = (
  gameRunning: boolean,
  hotSwapEnabled: boolean,
): WardrobeMode =>
  !gameRunning ? "now" : hotSwapEnabled ? "nextMatch" : "view";

export type PickStatus =
  | { kind: "applying" }
  | { kind: "applied" }
  | { kind: "notApplied" }
  | { kind: "gameStarted" }
  | { kind: "preparing" }
  | { kind: "ready" }
  | { kind: "readyHideoutLater" }
  | { kind: "inMatch" }
  | { kind: "waitsForClose" }
  | { kind: "refused"; reason: string }
  | { kind: "failed" };

/**
 * The refusal or failure the apply after a pick left, to tell right away.
 * A status left unchanged was set by an earlier apply, already told.
 */
export const pickApplyProblem = (
  before: HotSwapStatus | null,
  after: HotSwapStatus | null,
): PickStatus | null =>
  after !== before && after?.kind === "refused"
    ? { kind: "refused", reason: after.reason }
    : after !== before && after?.kind === "failed"
      ? { kind: "failed" }
      : null;

/** Whether a pick made with the game closed is what the hero now wears. */
export const pickWornStatus = (
  pick: string | null,
  wornIds: readonly string[],
): PickStatus =>
  (
    pick === null
      ? wornIds.length === 0
      : wornIds.length === 1 && wornIds[0] === pick
  )
    ? { kind: "applied" }
    : { kind: "notApplied" };

type PickNowOutcome = { status: PickStatus; drop: boolean };

/**
 * How a pick made with the game closed went, from what the hero wore before
 * and after its apply. A pick that changed nothing is dropped, so it never
 * lands later; one stopped halfway stays saved to finish at the next close.
 */
export const pickNowOutcome = (
  pick: string | null,
  wornBefore: readonly string[],
  wornAfter: readonly string[],
  stillSaved: boolean,
): PickNowOutcome => {
  const status = pickWornStatus(pick, wornAfter);
  if (status.kind === "applied") return { status, drop: false };
  const changed =
    wornAfter.length !== wornBefore.length ||
    wornAfter.some((id) => !wornBefore.includes(id));
  return changed && stillSaved
    ? { status: { kind: "waitsForClose" }, drop: false }
    : { status, drop: !changed };
};

/** One toast per hero, shared by the wardrobe and the apply at game close. */
export const pickToastId = (heroKey: string) => `wardrobe-pick:${heroKey}`;

/**
 * How far a pending pick got. Only an apply that names the hero confirms it:
 * a skin the profile cannot provide is dropped from the set without a refusal.
 */
export const pickStatus = (
  heroKey: string,
  status: HotSwapStatus | null,
  applying: boolean,
): PickStatus => {
  if (applying || status === null) return { kind: "preparing" };
  switch (status.kind) {
    case "applied":
      if (!status.heroes.includes(heroKey)) return { kind: "waitsForClose" };
      return { kind: status.hideoutPending ? "readyHideoutLater" : "ready" };
    case "inUse":
      return { kind: "inMatch" };
    case "refused":
      return { kind: "refused", reason: status.reason };
    case "failed":
      return { kind: "failed" };
    case "nothing":
    case "needsDownload":
    case "removing":
      return { kind: "waitsForClose" };
  }
};

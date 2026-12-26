import type { GameActivityMatchMode } from "@/types/generated/GameActivityMatchMode";
import { VOTE_MAX_OPTIONS, VOTE_MIN_OPTIONS } from "./constants";
import { type HeroTally, topHero } from "./hero-tally";
import type { OverlayPhase } from "./types";

export type AutoVoteHeroMode = "predicted" | "list";

/** "queue": one short vote per listed hero, one after another; "all": one vote on several listed heroes at once. */
export type AutoVoteFormat = "single" | "queue" | "all";

export const AUTO_VOTE_FORMATS: readonly AutoVoteFormat[] = [
  "single",
  "queue",
  "all",
];

export const isAutoVoteFormat = (value: string): value is AutoVoteFormat =>
  AUTO_VOTE_FORMATS.some((format) => format === value);

/** Heroes in turn and all at once walk the hero list, whatever the hero mode says. */
export const walksHeroList = (format: AutoVoteFormat) => format !== "single";

/** "unknown": a match the log never named, usually a 6v6 read before everyone loaded in. */
export const AUTO_VOTE_MATCH_MODES = [
  "standard",
  "streetBrawl",
  "botMatch",
  "unknown",
] as const;
export type AutoVoteMatchMode = (typeof AUTO_VOTE_MATCH_MODES)[number];

export const isAutoVoteMatchMode = (
  value: string,
): value is AutoVoteMatchMode =>
  AUTO_VOTE_MATCH_MODES.some((mode) => mode === value);

/** Shorter matches (a dodge, a quick leave) don't count as a game played. */
export const REAL_MATCH_MIN_MS = 5 * 60_000;

export type StreamAutoVote = {
  enabled: boolean;
  durationS: number;
  options: number;
  /** Hero keys the "list" mode votes for. */
  heroes: string[];
  heroMode: AutoVoteHeroMode;
  /** Matches that open a vote; practice never does. */
  modes: AutoVoteMatchMode[];
  format: AutoVoteFormat;
};

const AUTO_VOTE_DURATION_S = { min: 30, max: 180 };
export const AUTO_VOTE_DURATIONS_S: readonly number[] = [30, 60, 90, 120, 180];
export const AUTO_VOTE_OPTIONS = {
  min: VOTE_MIN_OPTIONS,
  max: VOTE_MAX_OPTIONS,
};

export const DEFAULT_STREAM_AUTO_VOTE: StreamAutoVote = {
  enabled: false,
  durationS: 60,
  options: 3,
  heroes: [],
  heroMode: "predicted",
  modes: ["standard", "streetBrawl", "unknown"],
  format: "single",
};

const clampInt = (
  value: number,
  { min, max }: { min: number; max: number },
  fallback: number,
) =>
  Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export const clampAutoVote = (settings: StreamAutoVote): StreamAutoVote => ({
  enabled: settings.enabled,
  durationS: clampInt(
    settings.durationS,
    AUTO_VOTE_DURATION_S,
    DEFAULT_STREAM_AUTO_VOTE.durationS,
  ),
  options: clampInt(
    settings.options,
    AUTO_VOTE_OPTIONS,
    DEFAULT_STREAM_AUTO_VOTE.options,
  ),
  heroes: [...new Set(settings.heroes)],
  heroMode: settings.heroMode === "list" ? "list" : "predicted",
  modes: [...new Set(settings.modes.filter(isAutoVoteMatchMode))],
  format: isAutoVoteFormat(settings.format) ? settings.format : "single",
});

/**
 * How long the lobby has to stay closed before a match left without an end
 * screen counts as over, so a reconnect or a gap in the live status does not.
 */
export const MATCH_LEFT_GRACE_MS = 30_000;

/** How long to keep showing `settled` before `next` counts as the phase. */
export const phaseSettleDelay = (
  settled: OverlayPhase,
  next: OverlayPhase,
  graceMs: number,
) =>
  settled === "match" && (next === "menu" || next === "queue") ? graceMs : 0;

/** What the auto vote remembers of the match being played. */
export type PlayedMatch = {
  hero: string | null;
  /** The lobby id, when the log gave a real one. */
  matchId: string | null;
  /** Unix ms; tells matches apart when there is no lobby id. */
  startedAt: number | null;
  /** The last mode the log named; the hideout forgets it, the match keeps it. */
  mode: GameActivityMatchMode | null;
  /** Unix ms the end screen opened or the match was left, as it happened. */
  endedAt: number | null;
};

export const NO_PLAYED_MATCH: PlayedMatch = {
  hero: null,
  matchId: null,
  startedAt: null,
  mode: null,
  endedAt: null,
};

/**
 * Updates the played match from the live phase as it is, not as held: once
 * the lobby is gone, the board may show the hideout's hero instead.
 */
export const trackPlayedMatch = (
  played: PlayedMatch,
  {
    prev,
    phase,
    lobbyId,
    heroKey,
    mode,
    now,
  }: {
    prev: OverlayPhase;
    phase: OverlayPhase;
    lobbyId: string | null | undefined;
    heroKey: string | null;
    mode: GameActivityMatchMode | null;
    now: number;
  },
): PlayedMatch => {
  const left = prev === "match" && (phase === "menu" || phase === "queue");
  if (phase === "postgame" || left) {
    const nextMode = (phase === "postgame" && mode) || played.mode;
    const endedAt = played.endedAt ?? now;
    return nextMode === played.mode && endedAt === played.endedAt
      ? played
      : { ...played, mode: nextMode, endedAt };
  }
  // The next launch can briefly show the old end screen again.
  if (phase === "offline" && played.endedAt !== null) return NO_PLAYED_MATCH;
  if (phase !== "loading" && phase !== "match") return played;
  // An empty or "0" id would make every later match look already handled.
  const id = lobbyId && Number(lobbyId) ? lobbyId : null;
  const newMatch =
    (phase === "loading" && prev !== "loading") ||
    (id !== null && id !== played.matchId);
  const known = newMatch ? NO_PLAYED_MATCH : played;
  return {
    hero: (phase === "match" ? heroKey : null) ?? known.hero,
    matchId: id ?? known.matchId,
    startedAt: known.startedAt ?? now,
    mode: mode ?? known.mode,
    // Back in the match after a disconnect: it has not ended.
    endedAt: null,
  };
};

/** The match just ended: the end screen opened, or the player left without one. */
export const matchEnded = (prev: OverlayPhase, next: OverlayPhase) =>
  (next === "postgame" && (prev === "match" || prev === "loading")) ||
  ((next === "menu" || next === "queue") && prev === "match");

/** The player left the end screen, or a match without one, for the hideout. */
export const backInHideout = (prev: OverlayPhase, next: OverlayPhase) =>
  (next === "menu" || next === "queue") &&
  (prev === "postgame" || prev === "match");

/** Practice (sandbox, tutorial, labs, private lobby) is never a match to vote after. */
export const autoVoteMatchMode = (
  mode: GameActivityMatchMode | null,
): AutoVoteMatchMode | null =>
  mode === "practice" ? null : (mode ?? "unknown");

/** The hero just played, else the one played most and most lately. */
export const predictedHero = (
  played: string | null,
  tally: HeroTally,
  now: number,
): string | null => played ?? topHero(tally, now);

/**
 * Heroes an auto vote may be for, best first. "list" takes the predicted hero
 * when listed, then goes round the list from the hero voted on last.
 */
export const autoVoteHeroes = ({
  mode,
  list,
  predicted,
  lastVoted,
}: {
  mode: AutoVoteHeroMode;
  list: readonly string[];
  predicted: string | null;
  lastVoted: string | null;
}): string[] => {
  if (mode === "predicted") return predicted ? [predicted] : [];
  const after = lastVoted === null ? -1 : list.indexOf(lastVoted);
  const rotation = [...list.slice(after + 1), ...list.slice(0, after + 1)];
  return predicted && list.includes(predicted)
    ? [predicted, ...rotation.filter((hero) => hero !== predicted)]
    : rotation;
};

/**
 * The skin a vote's champion row keeps: the profile's banked pick for the
 * hero, else the one it wears. A banked default look is no skin to keep.
 */
export const currentSkinId = <P>(
  picks: readonly { profileId: P; heroKey: string; remoteId: string | null }[],
  profileId: P,
  hero: string,
  wornId: string | undefined,
): string | null => {
  const pick = picks.find(
    (entry) => entry.profileId === profileId && entry.heroKey === hero,
  );
  return pick ? pick.remoteId : (wornId ?? null);
};

/** The other skins the hero wears with its current one. A banked pick replaces them all, so it has none. */
export const wornBesideCurrent = <P>(
  picks: readonly { profileId: P; heroKey: string }[],
  profileId: P,
  hero: string,
  wornIds: readonly string[],
): readonly string[] =>
  picks.some((entry) => entry.profileId === profileId && entry.heroKey === hero)
    ? []
    : wornIds.slice(1);

/** How often, and when last, votes offered a skin. */
export type SkinOffer = { count: number; lastAt: number };

export const recordSkinOffers = (
  offers: Readonly<Record<string, SkinOffer>>,
  remoteIds: readonly string[],
  at: number,
) => ({
  ...offers,
  ...Object.fromEntries(
    remoteIds.map((id) => [
      id,
      { count: (offers[id]?.count ?? 0) + 1, lastAt: at },
    ]),
  ),
});

/** Up to `count` skins, shown least and longest ago first, ties at random. */
export const leastShown =
  (offers: Readonly<Record<string, SkinOffer>>, random: () => number) =>
  (count: number, remoteIds: readonly string[]): string[] =>
    remoteIds
      .map((id) => ({
        id,
        count: offers[id]?.count ?? 0,
        lastAt: offers[id]?.lastAt ?? 0,
        roll: random(),
      }))
      .sort(
        (a, b) => a.count - b.count || a.lastAt - b.lastAt || a.roll - b.roll,
      )
      .slice(0, count)
      .map((entry) => entry.id);

/**
 * A vote's skins for one hero, or null when too few are clean. A current skin
 * among the candidates leads as the champion chat may keep, so one challenger
 * is enough; challengers skip unreviewed suggestions, unticked
 * skins and those the hero already wears.
 */
export const pickVoteSkins = ({
  candidates,
  current,
  unticked,
  unreviewed,
  alsoWorn,
  options,
  pick,
}: {
  candidates: readonly string[];
  current: string | null;
  unticked: readonly string[];
  unreviewed: ReadonlySet<string>;
  alsoWorn: readonly string[];
  /** Rows in the vote, champion included. */
  options: number;
  pick: (count: number, remoteIds: readonly string[]) => string[];
}): { remoteIds: string[]; champion: boolean } | null => {
  const champion =
    current !== null && candidates.includes(current) ? current : null;
  const pool = candidates.filter(
    (remoteId) =>
      remoteId !== current &&
      !unreviewed.has(remoteId) &&
      !alsoWorn.includes(remoteId) &&
      !unticked.includes(remoteId),
  );
  if (pool.length < (champion ? 1 : VOTE_MIN_OPTIONS)) return null;
  return champion
    ? { remoteIds: [champion, ...pick(options - 1, pool)], champion: true }
    : { remoteIds: pick(options, pool), champion: false };
};

/** What picks a hero's vote skins. */
export type VoteSkinContext = {
  /** `voteCandidates`, by hero. */
  candidates: ReadonlyMap<string, readonly { remoteId: string }[]>;
  /** The skins the streamer unticked, per hero. */
  unticked: Readonly<Record<string, readonly string[]>>;
  /** Chat suggestions downloaded without the streamer looking; never offered. */
  unreviewed: ReadonlySet<string>;
  /** The hero's banked pick, else the skin it wears; the vote's champion. */
  current: (hero: string) => string | null;
  /** From `wornBesideCurrent`. */
  alsoWorn: (hero: string) => readonly string[];
  /** Rows in the vote, champion included. */
  options: number;
  pick: (count: number, remoteIds: readonly string[]) => string[];
};

/** `pickVoteSkins` for one hero. */
export const heroVoteSkins = (heroKey: string, ctx: VoteSkinContext) =>
  pickVoteSkins({
    candidates: (ctx.candidates.get(heroKey) ?? []).map(
      (skin) => skin.remoteId,
    ),
    current: ctx.current(heroKey),
    unticked: ctx.unticked[heroKey] ?? [],
    unreviewed: ctx.unreviewed,
    alsoWorn: ctx.alsoWorn(heroKey),
    options: ctx.options,
    pick: ctx.pick,
  });

export type AutoVoteContext = VoteSkinContext & {
  matchKey: string;
  lastAutoVoteMatchKey: string | null;
  /** From `autoVoteHeroes`; the first with enough skins gets the vote. */
  heroes: readonly string[];
  voteOpen: boolean;
  /** The gate the manual Start vote goes through. */
  ready: boolean;
  /** From `autoVoteMatchMode`; null for practice. */
  mode: AutoVoteMatchMode | null;
  modes: readonly AutoVoteMatchMode[];
  /** Loading to end screen; null when the start was not seen, which never votes. */
  playedMs: number | null;
};

type AutoVoteBlocker = "notReady" | "voteOpen" | "noHero" | "tooFewSkins";

export type AutoVotePlan =
  | { kind: "open"; heroKey: string; remoteIds: string[]; champion: boolean }
  | { kind: "blocked"; reason: AutoVoteBlocker; hero: string | null };

const blocked = (
  reason: AutoVoteBlocker,
  hero: string | null = null,
): AutoVotePlan => ({ kind: "blocked", reason, hero });

/**
 * The vote to open once back in the hideout after a real match, or why none
 * can; null when no match just ended, it was not one to vote after, or it
 * already had its vote.
 */
export const planAutoVote = (
  prev: OverlayPhase,
  next: OverlayPhase,
  ctx: AutoVoteContext,
): AutoVotePlan | null => {
  if (!backInHideout(prev, next)) return null;
  if (ctx.matchKey === ctx.lastAutoVoteMatchKey) return null;
  if (ctx.mode === null || !ctx.modes.includes(ctx.mode)) return null;
  if (ctx.playedMs === null || ctx.playedMs < REAL_MATCH_MIN_MS) return null;
  if (!ctx.ready) return blocked("notReady");
  if (ctx.voteOpen) return blocked("voteOpen");
  for (const heroKey of ctx.heroes) {
    const skins = heroVoteSkins(heroKey, ctx);
    if (skins) return { kind: "open", heroKey, ...skins };
  }
  return blocked(
    ctx.heroes.length ? "tooFewSkins" : "noHero",
    ctx.heroes[0] ?? null,
  );
};

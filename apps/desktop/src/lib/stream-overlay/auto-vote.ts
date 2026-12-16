import { VOTE_MAX_OPTIONS, VOTE_MIN_OPTIONS } from "./constants";
import { type HeroTally, topHero } from "./hero-tally";
import type { OverlayPhase } from "./types";

export type AutoVoteHeroMode = "predicted" | "list";

export type StreamAutoVote = {
  enabled: boolean;
  durationS: number;
  options: number;
  /** Hero keys the "list" mode votes for. */
  heroes: string[];
  heroMode: AutoVoteHeroMode;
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
});

/**
 * How long the lobby has to stay closed before a match left without an end
 * screen counts as over, so a reconnect or a gap in the live status does not.
 */
export const MATCH_LEFT_GRACE_MS = 30_000;

/** How long to keep showing `settled` before `next` counts as the phase. */
export const phaseSettleDelay = (settled: OverlayPhase, next: OverlayPhase) =>
  settled === "match" && (next === "menu" || next === "queue")
    ? MATCH_LEFT_GRACE_MS
    : 0;

/** What the auto vote remembers of the match being played. */
export type PlayedMatch = {
  hero: string | null;
  /** The lobby id, when the log gave a real one. */
  matchId: string | null;
  /** Unix ms; tells matches apart when there is no lobby id. */
  startedAt: number | null;
};

export const NO_PLAYED_MATCH: PlayedMatch = {
  hero: null,
  matchId: null,
  startedAt: null,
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
    now,
  }: {
    prev: OverlayPhase;
    phase: OverlayPhase;
    lobbyId: string | null | undefined;
    heroKey: string | null;
    now: number;
  },
): PlayedMatch => {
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
  };
};

/** The match just ended: the end screen opened, or the player left without one. */
export const matchEnded = (prev: OverlayPhase, next: OverlayPhase) =>
  (next === "postgame" && (prev === "match" || prev === "loading")) ||
  ((next === "menu" || next === "queue") && prev === "match");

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

/** Up to `count` items in random order. */
export const pickRandom = <T>(count: number, items: readonly T[]): T[] => {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
};

export type AutoVoteContext = {
  matchKey: string;
  lastAutoVoteMatchKey: string | null;
  /** From `autoVoteHeroes`; the first with enough skins gets the vote. */
  heroes: readonly string[];
  voteOpen: boolean;
  /** The gate the manual Start vote goes through. */
  ready: boolean;
  /** `voteCandidates`, by hero. */
  candidates: ReadonlyMap<string, readonly { remoteId: string }[]>;
  /** The streamer's approved skins per hero; none listed allows them all. */
  approved: Readonly<Record<string, readonly string[]>>;
  /** Chat suggestions downloaded without the streamer looking; never offered. */
  unreviewed: ReadonlySet<string>;
  /** The skin the hero wears now and any pick waiting for the next match. */
  wornRemoteIds: (hero: string) => readonly string[];
  options: number;
  pick: (count: number, remoteIds: readonly string[]) => string[];
};

/** The vote to open as a match ends, or null. */
export const planAutoVote = (
  prev: OverlayPhase,
  next: OverlayPhase,
  ctx: AutoVoteContext,
): { heroKey: string; remoteIds: string[] } | null => {
  if (!matchEnded(prev, next) || ctx.voteOpen || !ctx.ready) return null;
  if (ctx.matchKey === ctx.lastAutoVoteMatchKey) return null;
  for (const heroKey of ctx.heroes) {
    const approved = ctx.approved[heroKey] ?? [];
    const worn = ctx.wornRemoteIds(heroKey);
    const pool = (ctx.candidates.get(heroKey) ?? [])
      .map((skin) => skin.remoteId)
      .filter(
        (remoteId) =>
          !worn.includes(remoteId) &&
          !ctx.unreviewed.has(remoteId) &&
          (approved.length === 0 || approved.includes(remoteId)),
      );
    if (pool.length >= VOTE_MIN_OPTIONS) {
      return { heroKey, remoteIds: ctx.pick(ctx.options, pool) };
    }
  }
  return null;
};

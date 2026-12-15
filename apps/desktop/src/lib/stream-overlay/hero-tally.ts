export type HeroTallyEntry = { count: number; lastPlayedAt: number };

/** Matches played per hero key, with when the last one ended (Unix ms). */
export type HeroTally = Record<string, HeroTallyEntry>;

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_LIFE_DAYS = 14;
const HISTORY_MATCHES = 50;

export const recordHeroPlayed = (
  tally: HeroTally,
  hero: string,
  at: number,
) => ({
  ...tally,
  [hero]: { count: (tally[hero]?.count ?? 0) + 1, lastPlayedAt: at },
});

/** The latest matches of a deadlock-api history, as a tally. `start_time` is Unix seconds. */
export const historyTally = (
  matches: readonly { hero_id: number; start_time: number }[],
  heroKeyOf: (heroId: number) => string | null,
) => {
  const tally = new Map<string, HeroTallyEntry>();
  const latest = [...matches]
    .sort((a, b) => b.start_time - a.start_time)
    .slice(0, HISTORY_MATCHES);
  for (const match of latest) {
    const hero = heroKeyOf(match.hero_id);
    if (!hero) continue;
    const entry = tally.get(hero);
    tally.set(hero, {
      count: (entry?.count ?? 0) + 1,
      lastPlayedAt: Math.max(entry?.lastPlayedAt ?? 0, match.start_time * 1000),
    });
  }
  return Object.fromEntries(tally);
};

/**
 * Per hero, the larger count: the DMM tally and the API history mostly hold
 * the same matches, so adding them would count those twice.
 */
export const mergeTallies = (a: HeroTally, b: HeroTally) => {
  const merged = new Map(Object.entries(a));
  for (const [hero, entry] of Object.entries(b)) {
    const other = merged.get(hero);
    merged.set(
      hero,
      other
        ? {
            count: Math.max(other.count, entry.count),
            lastPlayedAt: Math.max(other.lastPlayedAt, entry.lastPlayedAt),
          }
        : entry,
    );
  }
  return Object.fromEntries(merged);
};

/** Matches played, halved for every two weeks since the last one. */
const heroScore = (entry: HeroTallyEntry, now: number) =>
  entry.count *
  0.5 ** (Math.max(0, now - entry.lastPlayedAt) / DAY_MS / HALF_LIFE_DAYS);

export const topHero = (tally: HeroTally, now: number): string | null => {
  let best: string | null = null;
  let bestScore = 0;
  for (const [hero, entry] of Object.entries(tally)) {
    const score = heroScore(entry, now);
    if (score > bestScore) {
      best = hero;
      bestScore = score;
    }
  }
  return best;
};

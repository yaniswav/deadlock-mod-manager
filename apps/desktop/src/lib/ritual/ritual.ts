import { groupModsByHero, type HeroSelectableMod } from "@/lib/mods/hero-mods";
import type { MatchHistoryEntry } from "@/lib/stats/api";
import { matchStatus } from "@/lib/stats/derive";
import { ModStatus } from "@/types/mods";

/** A short match says little about pace; souls a minute only count past this. */
const MIN_PUSH_SECONDS = 15 * 60;

interface HeroSouls {
  heroId: number;
  souls: number;
  matches: number;
  wins: number;
}

export interface RitualMatches {
  /** Unix seconds of the first and last match counted. */
  from: number;
  to: number;
  matches: number;
  wins: number;
  seconds: number;
  souls: number;
  /** Most souls first. */
  heroes: HeroSouls[];
  /** The match with the best souls a minute, among the long enough ones. */
  biggestPush: { match: MatchHistoryEntry; soulsPerMinute: number } | null;
}

/** The player's matches from `since` (unix seconds) on, or null without any. */
export const ritualMatches = (
  history: readonly MatchHistoryEntry[],
  since: number,
): RitualMatches | null => {
  const matches = history.filter(
    (match) => match.start_time >= since && matchStatus(match) !== "abandoned",
  );
  if (matches.length === 0) return null;

  const byHero = new Map<number, HeroSouls>();
  let biggestPush: RitualMatches["biggestPush"] = null;
  for (const match of matches) {
    const won = matchStatus(match) === "win";
    const hero = byHero.get(match.hero_id) ?? {
      heroId: match.hero_id,
      souls: 0,
      matches: 0,
      wins: 0,
    };
    hero.souls += match.net_worth;
    hero.matches += 1;
    hero.wins += won ? 1 : 0;
    byHero.set(match.hero_id, hero);

    if (match.match_duration_s >= MIN_PUSH_SECONDS) {
      const soulsPerMinute = match.net_worth / (match.match_duration_s / 60);
      if (biggestPush === null || soulsPerMinute > biggestPush.soulsPerMinute) {
        biggestPush = { match, soulsPerMinute };
      }
    }
  }

  const starts = matches.map((match) => match.start_time);
  return {
    from: Math.min(...starts),
    to: Math.max(...starts),
    matches: matches.length,
    wins: matches.filter((match) => matchStatus(match) === "win").length,
    seconds: matches.reduce((sum, match) => sum + match.match_duration_s, 0),
    souls: matches.reduce((sum, match) => sum + match.net_worth, 0),
    heroes: [...byHero.values()].sort((a, b) => b.souls - a.souls),
    biggestPush,
  };
};

interface HeroLook<T> {
  hero: string;
  /** Skins in the library for this hero. */
  skins: number;
  /** The skin the hero wears now, when one is enabled. */
  worn: T | null;
}

export interface RitualArsenal<T> {
  /** Mods installed and enabled right now. */
  installed: number;
  /** Heroes with at least one skin, most skins first. */
  looks: HeroLook<T>[];
}

/** What the library holds now: DMM keeps no history of it. */
export const ritualArsenal = <T extends HeroSelectableMod>(
  localMods: T[],
): RitualArsenal<T> => {
  const groups = groupModsByHero(localMods, {
    includeExtras: false,
    hidden: new Set(),
  });
  const looks = [...groups]
    .filter(([, group]) => group.skins.length > 0)
    .map(([hero, group]) => ({
      hero,
      skins: group.skins.length,
      worn: group.activeSkins[0] ?? null,
    }))
    .sort((a, b) => b.skins - a.skins || a.hero.localeCompare(b.hero));
  return {
    installed: localMods.filter((mod) => mod.status === ModStatus.Installed)
      .length,
    looks,
  };
};

import { normalizeHero } from "@deadlock-mods/shared";
import { useMemo } from "react";
import { useHeroCatalog, usePlayerScopedQuery } from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { getMatchHistory } from "@/lib/stats/api";
import { STATS_TTL } from "@/lib/stats/cache";
import { usePersistedStore } from "@/lib/store";
import { predictedHero } from "./auto-vote";
import { type HeroTally, historyTally, mergeTallies } from "./hero-tally";
import { useLiveHero } from "./use-live-hero";

/** DMM's own tally, seeded with the linked account's latest matches. */
export const useHeroTally = (): HeroTally => {
  const local = usePersistedStore((state) => state.streamHeroTally);
  const { accountId } = useSelectedSteamAccount();
  // Same key as the Stats page, so this shares its cached history.
  const history = usePlayerScopedQuery(
    accountId,
    { key: "match-history", ttl: STATS_TTL.matchHistory },
    getMatchHistory,
  );
  const { heroesById } = useHeroCatalog();
  const matches = history.data?.data;
  return useMemo(
    () =>
      mergeTallies(
        local,
        historyTally(matches ?? [], (id) =>
          normalizeHero(heroesById.get(id)?.name),
        ),
      ),
    [local, matches, heroesById],
  );
};

/** The hero on screen or just played, else the one played most lately. */
export const usePredictedHero = (): string | null => {
  const { heroKey } = useLiveHero();
  const tally = useHeroTally();
  return predictedHero(heroKey, tally, Date.now());
};

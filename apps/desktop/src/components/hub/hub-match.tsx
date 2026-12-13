import { LiveScoreboard } from "@/components/stats/live-scoreboard";
import {
  useHeroCatalog,
  usePlayerStats,
  useRankAssets,
} from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { ALL_STATS_SCOPE } from "@/lib/stats/scope";

/** The Live tab's view of the match, so the hub never needs its own. */
export const HubMatch = () => {
  const { accountId } = useSelectedSteamAccount();
  const stats = usePlayerStats(accountId);
  const { heroesById } = useHeroCatalog();
  const rankAssets = useRankAssets().data?.data ?? [];

  return (
    <LiveScoreboard
      heroesById={heroesById}
      rankAssets={rankAssets}
      // The Hub has its own fixture picker in development builds.
      mockPicker={false}
      advice='cards'
      scope={ALL_STATS_SCOPE}
      you={{ accountId, rank: stats.rank, matches: stats.allMatches }}
    />
  );
};

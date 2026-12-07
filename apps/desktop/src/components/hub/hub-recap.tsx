import { useTranslation } from "react-i18next";
import { formatUptime } from "@/components/launch-health/format";
import {
  LiveLastMatchCard,
  LiveSessionCard,
} from "@/components/stats/live-between";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import {
  useHeroCatalog,
  usePlayerStats,
  useRankAssets,
} from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { useLastSession } from "@/lib/launch-health/crash-suspect";
import { useLiveSession } from "@/lib/stats/live-session";
import { cn } from "@/lib/utils";

/** How the last game session ended, while the app has been open since. */
const LastSession = () => {
  const { t } = useTranslation();
  const report = useLastSession((state) => state.report);
  if (report === null) return null;
  const crashed = report.classification === "crash";

  return (
    <p
      className={cn(
        "rounded-lg border px-4 py-2.5 text-sm",
        crashed && "border-destructive/50 text-destructive",
      )}>
      {t(crashed ? "hub.recap.crashed" : "hub.recap.ended", {
        duration:
          report.uptimeSecs === null ? "–" : formatUptime(t, report.uptimeSecs),
      })}
    </p>
  );
};

const MatchRecap = () => {
  const { accountId } = useSelectedSteamAccount();
  const stats = usePlayerStats(accountId);
  const { heroesById } = useHeroCatalog();
  const rankAssets = useRankAssets().data?.data ?? [];
  const finalGrades = useLiveSession((state) => state.finalGrades);
  const [lastMatch] = [...stats.allMatches].sort(
    (a, b) => b.start_time - a.start_time,
  );

  return (
    <div className='grid items-stretch gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'>
      <LiveSessionCard
        badge={stats.rank?.badge}
        heroesById={heroesById}
        matches={stats.allMatches}
        rankAssets={rankAssets}
      />
      {lastMatch && (
        <LiveLastMatchCard
          grade={finalGrades[String(lastMatch.match_id)]}
          hero={heroesById.get(lastMatch.hero_id)}
          lastMatch={lastMatch}
        />
      )}
    </div>
  );
};

/** The last session and today's matches. */
export const HubRecap = () => {
  const statsEnabled = useFeatureEnabled("stats");
  return (
    <div className='flex flex-col gap-4'>
      <LastSession />
      {statsEnabled && <MatchRecap />}
    </div>
  );
};

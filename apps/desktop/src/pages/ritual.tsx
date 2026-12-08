import { Button } from "@deadlock-mods/ui/components/button";
import { Loader2 } from "@deadlock-mods/ui/icons";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { RitualStoryPlayer } from "@/components/ritual/ritual-story";
import {
  useHeroCatalog,
  usePlayerStats,
  useRankAssets,
} from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { filterHiddenNSFWItems } from "@/lib/mods/nsfw-visibility";
import {
  recapYear,
  ritualArsenal,
  ritualMatches,
  ritualMoments,
  yearSpan,
} from "@/lib/ritual/ritual";
import type { RitualStory } from "@/lib/ritual/story";
import type { RankAsset } from "@/lib/stats/api";
import { usePersistedStore } from "@/lib/store";

const NO_RANKS: RankAsset[] = [];

/** The player's year as a story, pushed down one lane objective by objective. */
const Ritual = () => {
  const { t, i18n } = useTranslation();
  const { accountId } = useSelectedSteamAccount();
  const stats = usePlayerStats(accountId);
  const { heroesById, isPending: heroesPending } = useHeroCatalog();
  const localMods = usePersistedStore((state) => state.localMods);
  const hideNSFW = usePersistedStore((state) => state.nsfwSettings.hideNSFW);
  const hiddenHeroMods = usePersistedStore((state) => state.hiddenHeroMods);
  const ranks = useRankAssets();
  const rankAssets = ranks.data?.data ?? NO_RANKS;
  const year = recapYear(new Date());
  const ritual = useMemo(
    () => ritualMatches(stats.allMatches, yearSpan(year)),
    [stats.allMatches, year],
  );
  const moments = useMemo(
    () =>
      ritualMoments(
        stats.allMatches,
        yearSpan(year),
        ritual?.biggestPush?.match.match_id,
      ),
    [stats.allMatches, year, ritual],
  );
  // Hidden and, when asked, NSFW skins stay out of the recap, as in the Wardrobe.
  const arsenal = useMemo(
    () =>
      ritualArsenal(
        (filterHiddenNSFWItems(localMods, hideNSFW) ?? []).filter(
          (mod) => !hiddenHeroMods[mod.remoteId],
        ),
      ),
    [localMods, hideNSFW, hiddenHeroMods],
  );
  const story = useMemo((): RitualStory | null => {
    if (ritual === null) return null;
    const day = (seconds: number) =>
      new Date(seconds * 1000).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "short",
      });
    return {
      ritual,
      moments,
      arsenal,
      period: t("ritual.period", {
        from: day(ritual.from),
        to: day(ritual.to),
        year,
      }),
      heroesById,
      rankAssets,
      accountId,
    };
  }, [
    ritual,
    moments,
    arsenal,
    heroesById,
    rankAssets,
    accountId,
    year,
    t,
    i18n.language,
  ]);

  // Shown once everything it tells has landed, so the story doesn't start over with late data.
  if (
    stats.matchesPending ||
    stats.localMatchesLoading ||
    heroesPending ||
    ranks.isLoading
  ) {
    return (
      <div className='flex flex-1 items-center justify-center gap-2 text-muted-foreground'>
        <Loader2 className='h-4 w-4 animate-spin' />
        {t("ritual.loading")}
      </div>
    );
  }
  if (accountId !== null && stats.isError && story === null) {
    return (
      <div className='flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground'>
        {t("ritual.error")}
        <Button
          onClick={() => stats.refetchMatches()}
          size='sm'
          variant='outline'>
          {t("ritual.retry")}
        </Button>
      </div>
    );
  }
  if (story === null) {
    return (
      <div className='flex flex-1 items-center justify-center text-muted-foreground'>
        {t(accountId === null ? "ritual.noAccount" : "ritual.empty", { year })}
      </div>
    );
  }

  return (
    <div className='flex w-full flex-1 items-center justify-center overflow-y-auto py-8'>
      <RitualStoryPlayer story={story} />
    </div>
  );
};

export default Ritual;

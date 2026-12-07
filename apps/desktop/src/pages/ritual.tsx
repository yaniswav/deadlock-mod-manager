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
  ritualArsenal,
  ritualMatches,
  ritualMoments,
} from "@/lib/ritual/ritual";
import type { RitualStory } from "@/lib/ritual/story";
import { usePersistedStore } from "@/lib/store";

const SHOWCASE_HEROES = 6;

const yearStart = () =>
  new Date(new Date().getFullYear(), 0, 1).getTime() / 1000;

/** The player's year as a story, pushed down one lane objective by objective. */
const Ritual = () => {
  const { t, i18n } = useTranslation();
  const { accountId } = useSelectedSteamAccount();
  const stats = usePlayerStats(accountId);
  const { heroesById } = useHeroCatalog();
  const localMods = usePersistedStore((state) => state.localMods);
  const hideNSFW = usePersistedStore((state) => state.nsfwSettings.hideNSFW);
  const hiddenHeroMods = usePersistedStore((state) => state.hiddenHeroMods);
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const rankAssets = useRankAssets().data?.data;
  const ritual = useMemo(
    () => ritualMatches(stats.allMatches, yearStart()),
    [stats.allMatches],
  );
  const moments = useMemo(
    () => ritualMoments(stats.allMatches, yearStart()),
    [stats.allMatches],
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

  if (stats.isPending) {
    return (
      <div className='flex flex-1 items-center justify-center gap-2 text-muted-foreground'>
        <Loader2 className='h-4 w-4 animate-spin' />
        {t("ritual.loading")}
      </div>
    );
  }
  if (ritual === null) {
    return (
      <div className='flex flex-1 items-center justify-center text-muted-foreground'>
        {t(accountId === null ? "ritual.noAccount" : "ritual.empty")}
      </div>
    );
  }

  const day = (seconds: number) =>
    new Date(seconds * 1000).toLocaleDateString(i18n.language, {
      day: "numeric",
      month: "short",
    });
  const period = t("ritual.period", {
    from: day(ritual.from),
    to: day(ritual.to),
    year: new Date(ritual.to * 1000).getFullYear(),
  });
  const showcaseHeroes =
    mainHeroes.length > 0
      ? mainHeroes
      : ritual.heroes.flatMap(
          ({ heroId }) => heroesById.get(heroId)?.name ?? [],
        );
  const story: RitualStory = {
    ritual,
    moments,
    arsenal,
    period,
    heroesById,
    rankAssets: rankAssets ?? [],
    showcase: showcaseHeroes.slice(0, SHOWCASE_HEROES).map((hero) => ({
      hero,
      worn: arsenal.looks.find((look) => look.hero === hero)?.worn ?? null,
    })),
  };

  return (
    <div className='flex w-full flex-1 items-center justify-center overflow-y-auto py-8'>
      <RitualStoryPlayer story={story} />
    </div>
  );
};

export default Ritual;

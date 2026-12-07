import { Loader2 } from "@deadlock-mods/ui/icons";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { RitualArsenal } from "@/components/ritual/ritual-arsenal";
import { RitualChapter } from "@/components/ritual/ritual-chapter";
import { RitualPush } from "@/components/ritual/ritual-push";
import { RitualShowcase } from "@/components/ritual/ritual-showcase";
import { RitualSouls } from "@/components/ritual/ritual-souls";
import { RitualTally } from "@/components/ritual/ritual-tally";
import { useHeroCatalog, usePlayerStats } from "@/hooks/use-player-stats";
import { useSelectedSteamAccount } from "@/hooks/use-steam-accounts";
import { ritualArsenal, ritualMatches } from "@/lib/ritual/ritual";
import { usePersistedStore } from "@/lib/store";

const SHOWCASE_HEROES = 6;

const yearStart = () =>
  new Date(new Date().getFullYear(), 0, 1).getTime() / 1000;

/** The player's year as a lane pushed objective by objective, up to the Patron's tally. */
const Ritual = () => {
  const { t, i18n } = useTranslation();
  const { accountId } = useSelectedSteamAccount();
  const stats = usePlayerStats(accountId);
  const { heroesById } = useHeroCatalog();
  const localMods = usePersistedStore((state) => state.localMods);
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const ritual = useMemo(
    () => ritualMatches(stats.allMatches, yearStart()),
    [stats.allMatches],
  );
  const arsenal = useMemo(() => ritualArsenal(localMods), [localMods]);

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
  const topHero = heroesById.get(ritual.heroes[0]?.heroId ?? -1);
  const showcaseHeroes =
    mainHeroes.length > 0
      ? mainHeroes
      : ritual.heroes.flatMap(
          ({ heroId }) => heroesById.get(heroId)?.name ?? [],
        );
  const showcase = showcaseHeroes.slice(0, SHOWCASE_HEROES).map((hero) => ({
    hero,
    worn: arsenal.looks.find((look) => look.hero === hero)?.worn ?? null,
  }));
  const skins = arsenal.looks.reduce((sum, look) => sum + look.skins, 0);

  return (
    <div className='w-full overflow-y-auto px-8 pb-10 [scrollbar-gutter:stable]'>
      <header className='flex flex-col gap-2 pt-10 pb-14'>
        <span className='font-semibold text-primary text-xs uppercase tracking-[0.35em]'>
          {period}
        </span>
        <h1 className='font-bold font-primary text-6xl leading-none'>
          {t("ritual.title")}
        </h1>
        <p className='max-w-xl text-muted-foreground'>{t("ritual.intro")}</p>
      </header>
      <RitualChapter
        objective={t("ritual.objectives.guardian")}
        subtitle={t("ritual.arsenal.subtitle")}
        title={t("ritual.arsenal.title")}>
        <RitualArsenal arsenal={arsenal} />
      </RitualChapter>
      <RitualChapter
        objective={t("ritual.objectives.walker")}
        subtitle={t("ritual.souls.subtitle")}
        title={t("ritual.souls.title")}>
        <RitualSouls heroesById={heroesById} ritual={ritual} />
      </RitualChapter>
      {ritual.biggestPush && (
        <RitualChapter
          objective={t("ritual.objectives.baseGuardian")}
          subtitle={t("ritual.push.subtitle")}
          title={t("ritual.push.title")}>
          <RitualPush
            hero={heroesById.get(ritual.biggestPush.match.hero_id)}
            push={ritual.biggestPush}
          />
        </RitualChapter>
      )}
      {showcase.length > 0 && (
        <RitualChapter
          objective={t("ritual.objectives.shrines")}
          subtitle={t("ritual.showcase.subtitle")}
          title={t("ritual.showcase.title")}>
          <RitualShowcase looks={showcase} />
        </RitualChapter>
      )}
      <RitualChapter
        last
        objective={t("ritual.objectives.patron")}
        subtitle={t("ritual.tally.subtitle")}
        title={t("ritual.tally.title")}>
        <RitualTally
          installed={arsenal.installed}
          period={period}
          ritual={ritual}
          skins={skins}
          topHero={topHero}
        />
      </RitualChapter>
    </div>
  );
};

export default Ritual;

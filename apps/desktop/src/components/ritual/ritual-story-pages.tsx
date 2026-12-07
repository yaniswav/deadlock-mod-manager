import type { ReactNode } from "react";
import type { DeadlockHero } from "@/lib/deadlock-api";
import type { RitualStory } from "@/lib/ritual/story";
import { HeroArrival } from "./hero-arrival";
import { MapArt, RecordArt } from "./match-art";
import { ArsenalLedger, PageArsenal } from "./pages/page-arsenal";
import { DayArt, PageDay } from "./pages/page-day";
import { PageHero } from "./pages/page-hero";
import { HeroesArt, PageHeroes } from "./pages/page-heroes";
import { IntroSeal, PageIntro } from "./pages/page-intro";
import { PageLook } from "./pages/page-look";
import { PageKills, PagePush } from "./pages/page-push";
import { PageRank, RankArt } from "./pages/page-rank";
import { PageReveal, RevealStage, revealHero } from "./pages/page-reveal";
import { PageSouls } from "./pages/page-souls";
import { PageStreak, StreakArt } from "./pages/page-streak";
import { PageTicket } from "./pages/page-ticket";
import { PageToken, TokenArt } from "./pages/page-token";
import { PageWeek, WeekArt } from "./pages/page-week";
import type { RitualTone } from "./ritual-page";
import { SoulUrn } from "./soul-urn";

export interface StoryPage {
  id: string;
  tone: RitualTone;
  /** The i18n key of the lane objective, or null for the opening. */
  objective: string | null;
  /** The hero whose art fills the right of the page. */
  hero?: DeadlockHero;
  /** Drawn over the art, mounted only while the page shows unless exported. */
  art?: (active: boolean) => ReactNode;
  /** The art fills the page; the text keeps the left over a shade. */
  fullBleed?: boolean;
  /** How long the page stays before turning on its own, when not the default. */
  durationMs?: number;
  /** Pages the player works with stop the story from turning on its own. */
  interactive?: boolean;
  render: (active: boolean) => ReactNode;
}

/** The story's pages in lane order; a page without enough data is left out. */
export const storyPages = (story: RitualStory): StoryPage[] => {
  const { ritual, moments, heroesById } = story;
  const main = heroesById.get(
    [...ritual.heroes].sort((a, b) => b.matches - a.matches)[0]?.heroId ?? -1,
  );
  const pages: (StoryPage | false | null)[] = [
    {
      id: "intro",
      tone: "opening",
      objective: null,
      art: () => <IntroSeal story={story} />,
      render: () => <PageIntro story={story} />,
    },
    story.arsenal.looks.length > 0 && {
      id: "arsenal",
      tone: "guardian",
      objective: "ritual.objectives.guardian",
      art: () => <ArsenalLedger story={story} />,
      render: () => <PageArsenal story={story} />,
    },
    story.arsenal.looks.length > 0 && {
      id: "look",
      tone: "guardian",
      objective: "ritual.objectives.guardian",
      render: () => <PageLook story={story} />,
    },
    {
      id: "souls",
      tone: "walker",
      objective: "ritual.objectives.walker",
      art: () => <SoulUrn />,
      render: () => <PageSouls story={story} />,
    },
    {
      id: "hero",
      tone: "walker",
      objective: "ritual.objectives.walker",
      ...(main && {
        hero: main,
        fullBleed: true,
        art: (active: boolean) => (
          <HeroArrival active={active} hero={main} story={story} />
        ),
      }),
      render: () => <PageHero story={story} />,
    },
    ritual.heroes.length > 1 && {
      id: "heroes",
      tone: "walker",
      objective: "ritual.objectives.walker",
      art: () => <HeroesArt story={story} />,
      render: () => <PageHeroes story={story} />,
    },
    {
      id: "week",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      art: () => <WeekArt story={story} />,
      render: () => <PageWeek story={story} />,
    },
    moments.busiestDay && {
      id: "day",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      art: () => moments.busiestDay && <DayArt busiest={moments.busiestDay} />,
      render: () =>
        moments.busiestDay && (
          <PageDay busiest={moments.busiestDay} story={story} />
        ),
    },
    ritual.biggestPush && {
      id: "push",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      art: () =>
        ritual.biggestPush && (
          <RecordArt match={ritual.biggestPush.match} story={story} />
        ),
      render: () =>
        ritual.biggestPush && (
          <PagePush push={ritual.biggestPush} story={story} />
        ),
    },
    moments.mostKills && {
      id: "kills",
      tone: "walker",
      objective: "ritual.objectives.walker",
      art: () =>
        moments.mostKills && <MapArt match={moments.mostKills} story={story} />,
      render: () =>
        moments.mostKills && (
          <PageKills match={moments.mostKills} story={story} />
        ),
    },
    moments.longestWinStreak > 1 && {
      id: "streak",
      tone: "shrines",
      objective: "ritual.objectives.shrines",
      art: () => <StreakArt story={story} />,
      render: () => <PageStreak story={story} />,
    },
    revealHero(story) && {
      id: "reveal",
      tone: "shrines",
      objective: "ritual.objectives.shrines",
      art: (active) => <RevealStage active={active} story={story} />,
      render: () => <PageReveal story={story} />,
    },
    moments.rank && {
      id: "rank",
      tone: "patron",
      objective: "ritual.objectives.patron",
      art: () => moments.rank && <RankArt rank={moments.rank} story={story} />,
      render: () =>
        moments.rank && <PageRank rank={moments.rank} story={story} />,
    },
    {
      id: "token",
      tone: "patron",
      objective: "ritual.objectives.patron",
      art: () => <TokenArt story={story} />,
      render: () => <PageToken story={story} />,
    },
    {
      id: "ticket",
      tone: "opening",
      objective: "ritual.objectives.patron",
      render: () => <PageTicket story={story} />,
    },
  ];
  return pages.filter((page): page is StoryPage => Boolean(page));
};

/** The heroes the story shows in 3D: the main on its page, then the one revealed. */
export const modelHeroes = (story: RitualStory): DeadlockHero[] => {
  const ids = [
    [...story.ritual.heroes].sort((a, b) => b.matches - a.matches)[0]?.heroId,
    revealHero(story)?.heroId,
  ];
  return [...new Set(ids)].flatMap((id) => {
    const hero = id === undefined ? undefined : story.heroesById.get(id);
    return hero ? [hero] : [];
  });
};

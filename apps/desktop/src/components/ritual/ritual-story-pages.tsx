import type { ReactNode } from "react";
import type { DeadlockHero } from "@/lib/deadlock-api";
import type { RitualStory } from "@/lib/ritual/story";
import { HeroStage } from "./hero-stage";
import { PageArsenal } from "./pages/page-arsenal";
import { PageDay } from "./pages/page-day";
import { PageHero } from "./pages/page-hero";
import { PageHeroes } from "./pages/page-heroes";
import { PageIntro } from "./pages/page-intro";
import { PageLook } from "./pages/page-look";
import { PageKills, PagePush } from "./pages/page-push";
import { PageRank } from "./pages/page-rank";
import { PageReveal, RevealStage, revealHero } from "./pages/page-reveal";
import { PageSouls } from "./pages/page-souls";
import { PageStreak } from "./pages/page-streak";
import { PageTally } from "./pages/page-tally";
import { PageWeek } from "./pages/page-week";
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
  const deepestWardrobe = [...heroesById.values()].find(
    (hero) => hero.name === story.arsenal.looks[0]?.hero,
  );
  const stage = (hero: DeadlockHero | undefined) =>
    hero && {
      hero,
      art: (active: boolean) => (
        <HeroStage active={active} hero={hero} story={story} />
      ),
    };
  const pages: (StoryPage | false | null)[] = [
    {
      id: "intro",
      tone: "opening",
      objective: null,
      ...stage(main),
      render: () => <PageIntro story={story} />,
    },
    story.arsenal.looks.length > 0 && {
      id: "arsenal",
      tone: "guardian",
      objective: "ritual.objectives.guardian",
      ...stage(deepestWardrobe),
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
      ...stage(main),
      render: () => <PageHero story={story} />,
    },
    ritual.heroes.length > 1 && {
      id: "heroes",
      tone: "walker",
      objective: "ritual.objectives.walker",
      render: () => <PageHeroes story={story} />,
    },
    {
      id: "week",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      render: () => <PageWeek story={story} />,
    },
    moments.busiestDay && {
      id: "day",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      render: () =>
        moments.busiestDay && (
          <PageDay busiest={moments.busiestDay} story={story} />
        ),
    },
    ritual.biggestPush && {
      id: "push",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      ...stage(heroesById.get(ritual.biggestPush.match.hero_id)),
      render: () =>
        ritual.biggestPush && (
          <PagePush push={ritual.biggestPush} story={story} />
        ),
    },
    moments.mostKills && {
      id: "kills",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      ...stage(heroesById.get(moments.mostKills.hero_id)),
      render: () =>
        moments.mostKills && (
          <PageKills match={moments.mostKills} story={story} />
        ),
    },
    moments.longestWinStreak > 1 && {
      id: "streak",
      tone: "shrines",
      objective: "ritual.objectives.shrines",
      render: () => <PageStreak story={story} />,
    },
    revealHero(story) && {
      id: "reveal",
      tone: "shrines",
      objective: "ritual.objectives.shrines",
      hero: heroesById.get(revealHero(story)?.heroId ?? -1),
      art: (active) => <RevealStage active={active} story={story} />,
      render: () => <PageReveal story={story} />,
    },
    moments.rank && {
      id: "rank",
      tone: "patron",
      objective: "ritual.objectives.patron",
      render: () =>
        moments.rank && <PageRank rank={moments.rank} story={story} />,
    },
    {
      id: "tally",
      tone: "patron",
      objective: "ritual.objectives.patron",
      render: () => <PageTally story={story} />,
    },
  ];
  return pages.filter((page): page is StoryPage => Boolean(page));
};

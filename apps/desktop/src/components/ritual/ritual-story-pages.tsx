import type { ReactNode } from "react";
import { heroBackdrop, type RitualStory } from "@/lib/ritual/story";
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
import { RITUAL_TONES, type RitualTone } from "./ritual-page";
import { SoulUrn } from "./soul-urn";

export interface StoryPage {
  id: string;
  tone: RitualTone;
  /** The i18n key of the lane objective, or null for the opening. */
  objective: string | null;
  backdrop?: string;
  /** Drawn in the art's place, mounted only while the page shows unless exported. */
  art?: (active: boolean) => ReactNode;
  /** Pages the player works with stop the story from turning on its own. */
  interactive?: boolean;
  render: (active: boolean) => ReactNode;
}

/** The story's pages in lane order; a page without enough data is left out. */
export const storyPages = (story: RitualStory): StoryPage[] => {
  const { ritual, moments, heroesById } = story;
  const main = [...ritual.heroes].sort((a, b) => b.matches - a.matches)[0];
  const mainArt = heroBackdrop(heroesById.get(main?.heroId ?? -1));
  const deepestWardrobe = story.arsenal.looks[0]?.hero;
  const wardrobeArt = heroBackdrop(
    [...heroesById.values()].find((hero) => hero.name === deepestWardrobe),
  );
  const pages: (StoryPage | false | null)[] = [
    {
      id: "intro",
      tone: "opening",
      objective: null,
      backdrop: mainArt,
      render: () => <PageIntro story={story} />,
    },
    story.arsenal.looks.length > 0 && {
      id: "arsenal",
      tone: "guardian",
      objective: "ritual.objectives.guardian",
      backdrop: wardrobeArt,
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
      backdrop: mainArt,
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
      backdrop: heroBackdrop(heroesById.get(ritual.biggestPush.match.hero_id)),
      render: () =>
        ritual.biggestPush && (
          <PagePush push={ritual.biggestPush} story={story} />
        ),
    },
    moments.mostKills && {
      id: "kills",
      tone: "baseGuardian",
      objective: "ritual.objectives.baseGuardian",
      backdrop: heroBackdrop(heroesById.get(moments.mostKills.hero_id)),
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
      art: (active) => (
        <RevealStage
          active={active}
          backdrop={RITUAL_TONES.shrines}
          story={story}
        />
      ),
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

import { useTranslation } from "react-i18next";
import { rankLabel, resolveRank } from "@/lib/stats/api";
import type { RitualStory } from "@/lib/ritual/story";
import { RitualHeading } from "../ritual-figure";
import { Reveal } from "../ritual-motion";

const Badge = ({
  story,
  badge,
  delay,
  large,
}: {
  story: RitualStory;
  badge: number;
  delay: number;
  large?: boolean;
}) => {
  const { image } = resolveRank(badge, story.rankAssets);
  return (
    <Reveal className='flex flex-col items-start gap-2' delay={delay}>
      {image && (
        <img
          alt=''
          className={
            large
              ? "h-28 w-28 object-contain"
              : "h-16 w-16 object-contain opacity-70"
          }
          src={image}
        />
      )}
      <span
        className={
          large
            ? "font-bold font-primary text-[40px] leading-none"
            : "text-[15px]"
        }>
        {rankLabel(badge, story.rankAssets)}
      </span>
    </Reveal>
  );
};

/** Patron: where the rank started and where it stands. */
export const PageRank = ({
  story,
  rank,
}: {
  story: RitualStory;
  rank: NonNullable<RitualStory["moments"]["rank"]>;
}) => {
  const { t } = useTranslation();
  const climbed = rank.last > rank.first;
  return (
    <div className='flex flex-1 flex-col gap-8'>
      <RitualHeading>
        {t(
          climbed
            ? "ritual.rank.climbed"
            : rank.last === rank.first
              ? "ritual.rank.held"
              : "ritual.rank.fell",
        )}
      </RitualHeading>
      <Badge badge={rank.first} delay={400} story={story} />
      <Reveal delay={800}>
        <span className='block h-px w-24 bg-primary' />
      </Reveal>
      <Badge badge={rank.last} delay={1100} large story={story} />
    </div>
  );
};

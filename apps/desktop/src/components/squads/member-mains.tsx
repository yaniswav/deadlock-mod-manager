import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { flameTier, type MainPriorities } from "@/lib/squads/main-priorities";
import { memberMains } from "@/lib/squads/member-mains";

type MemberMainsProps = {
  mains: readonly string[] | null | undefined;
  priorities: MainPriorities | null | undefined;
};

export const MemberMains = ({ mains, priorities }: MemberMainsProps) => {
  const { t } = useTranslation();
  const heroes = memberMains(mains, priorities);
  if (heroes.length === 0) return null;
  const label = t("squads.member.mains", {
    heroes: heroes
      .map(({ hero, tier }) =>
        tier === "default"
          ? hero
          : t("squads.member.mainWithTier", {
              hero,
              tier: t(`squads.member.mainTier.${tier}`),
            }),
      )
      .join(", "),
  });

  return (
    <span
      aria-label={label}
      className='flex shrink-0 items-center gap-1'
      role='img'
      title={label}>
      {heroes.map(({ hero, tier }) => (
        <span
          className='main-flame main-flame-icon relative'
          data-tier={flameTier(tier)}
          key={hero}>
          <HeroIcon className='size-4' hero={hero} />
        </span>
      ))}
    </span>
  );
};

import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { memberMains } from "@/lib/squads/member-mains";

export const MemberMains = ({
  mains,
}: {
  mains: readonly string[] | null | undefined;
}) => {
  const { t } = useTranslation();
  const heroes = memberMains(mains);
  if (heroes.length === 0) return null;
  const label = t("squads.member.mains", { heroes: heroes.join(", ") });

  return (
    <span
      aria-label={label}
      className='flex shrink-0 items-center gap-0.5'
      role='img'
      title={label}>
      {heroes.map((hero) => (
        <HeroIcon className='size-4' hero={hero} key={hero} />
      ))}
    </span>
  );
};

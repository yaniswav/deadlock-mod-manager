import type { Loadout } from "@deadlock-mods/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { useFeatureEnabled } from "@/hooks/use-feature-enabled";
import { useModNames } from "@/lib/squads/use-mod-names";

type MemberLoadoutProps = {
  loadout: Loadout;
  /** Offers a way to the Hero Skins page next to each hero: the user's own row. */
  canChangeSkins?: boolean;
};

export const MemberLoadout = ({
  loadout,
  canChangeSkins = false,
}: MemberLoadoutProps) => {
  const { t } = useTranslation();
  const skinsEnabled = useFeatureEnabled("skins");
  const heroes = loadout.heroes
    .map((hero) => ({
      heroKey: hero.heroKey,
      skins: hero.mods.filter((mod) => mod.submissionType !== "sound"),
    }))
    .filter((hero) => hero.skins.length > 0);
  const modName = useModNames(
    heroes.flatMap((hero) => hero.skins.map((mod) => mod.remoteId)),
  );

  if (heroes.length === 0) {
    return (
      <p className='text-muted-foreground text-sm'>
        {t("squads.member.noSkins")}
      </p>
    );
  }
  return (
    <ul className='flex flex-col gap-1'>
      {heroes.map((hero) => (
        <li className='flex items-center gap-1.5 text-sm' key={hero.heroKey}>
          <HeroIcon hero={hero.heroKey} />
          <span className='shrink-0 font-medium'>{hero.heroKey}</span>
          <span className='min-w-0 truncate text-muted-foreground'>
            {hero.skins
              .map(
                (mod) =>
                  modName(mod.remoteId) ?? t("squads.member.unknownSkin"),
              )
              .join(", ")}
          </span>
          {canChangeSkins && skinsEnabled && (
            <Link
              className='ml-auto shrink-0 text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline'
              to='/skins'>
              {t("squads.member.changeSkin")}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
};

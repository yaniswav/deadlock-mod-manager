import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@deadlock-mods/ui/components/dropdown-menu";
import {
  CrownSimpleIcon,
  MinusCircleIcon,
  PlusIcon,
  StarIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  heroTier,
  type MainHeroTier,
  type MainRoster,
  setHeroTier,
} from "@/lib/squads/main-priorities";

type MainHeroTierMenuProps = {
  hero: string;
  roster: MainRoster;
  onChange: (roster: MainRoster) => void;
  /** The trigger: a single focusable element. */
  children: ReactNode;
};

export const MainHeroTierMenu = ({
  hero,
  roster,
  onChange,
  children,
}: MainHeroTierMenuProps) => {
  const { t } = useTranslation();
  const picked = roster.heroes.includes(hero);
  const tier = heroTier(roster.priorities, hero);
  const choose = (next: MainHeroTier | null) =>
    onChange(setHeroTier(roster, hero, next));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align='start' className='min-w-44'>
        <DropdownMenuLabel>{hero}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {!picked && (
          <DropdownMenuItem onSelect={() => choose("default")}>
            <PlusIcon />
            {t("squads.advanced.addToRoster")}
          </DropdownMenuItem>
        )}
        {tier !== "top" && (
          <DropdownMenuItem onSelect={() => choose("top")}>
            <CrownSimpleIcon weight='fill' />
            {t("squads.advanced.setTopPriority")}
          </DropdownMenuItem>
        )}
        {tier !== "high" && (
          <DropdownMenuItem onSelect={() => choose("high")}>
            <StarIcon weight='fill' />
            {t("squads.advanced.setPriority")}
          </DropdownMenuItem>
        )}
        {tier !== "default" && (
          <DropdownMenuItem onSelect={() => choose("default")}>
            <MinusCircleIcon />
            {t("squads.advanced.removePriority")}
          </DropdownMenuItem>
        )}
        {picked && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className='text-destructive focus:text-destructive'
              onSelect={() => choose(null)}>
              <XIcon />
              {t("squads.advanced.removeFromRoster")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

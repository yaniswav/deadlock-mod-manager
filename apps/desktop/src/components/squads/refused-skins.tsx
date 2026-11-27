import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { parseDismissedKey } from "@/lib/squads/reconcile";
import { useModNames } from "@/lib/squads/use-mod-names";
import { usePersistedStore } from "@/lib/store";

/** Friend skins the user ignored or took off, which the app no longer offers until allowed again. */
export const RefusedSkins = () => {
  const { t } = useTranslation();
  const dismissed = usePersistedStore((state) => state.dismissedFriendSkins);
  const forget = usePersistedStore((state) => state.forgetFriendSkinDismissals);
  const refused = Object.keys(dismissed).flatMap((key) => {
    const parts = parseDismissedKey(key);
    return parts ? [{ key, ...parts }] : [];
  });
  const modName = useModNames(refused.map((entry) => entry.remoteId));

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='font-bold text-sm'>{t("squads.advanced.refused")}</h3>
      {refused.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("squads.advanced.refusedEmpty")}
        </p>
      ) : (
        <ul className='flex flex-col gap-2'>
          {refused.map((entry) => (
            <li
              className='flex flex-wrap items-center justify-between gap-2 text-sm'
              key={entry.key}>
              <span className='flex items-center gap-1.5'>
                <HeroIcon hero={entry.heroKey} />
                {t("squads.reception.offered", {
                  hero: entry.heroKey,
                  mod:
                    modName(entry.remoteId) ?? t("squads.member.unknownSkin"),
                })}
              </span>
              <Button
                onClick={() => forget([entry.key])}
                size='sm'
                variant='outline'>
                {t("squads.advanced.allowAgain")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

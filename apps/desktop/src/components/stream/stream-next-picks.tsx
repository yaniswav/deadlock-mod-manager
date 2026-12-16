import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { StreamSection } from "./stream-section";

/** The skin each hero wears from the next match on, chat's winners included. */
export const StreamNextPicks = () => {
  const { t } = useTranslation();
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const picks = usePersistedStore((state) => state.ownSkinPicks);
  const localMods = usePersistedStore((state) => state.localMods);
  const own = picks.filter((pick) => pick.profileId === profileId);

  return (
    <StreamSection title={t("streamOverlay.nextPicks.title")}>
      {own.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.nextPicks.empty")}
        </p>
      ) : (
        <ul className='space-y-1.5 text-sm'>
          {own.map((pick) => {
            const mod = localMods.find(
              (entry) => entry.remoteId === pick.remoteId,
            );
            const name =
              pick.remoteId === null
                ? t("streamOverlay.nextPicks.default")
                : mod && !mod.isNSFW
                  ? mod.name
                  : t("streamOverlay.hiddenSkin");
            return (
              <li className='flex justify-between gap-3' key={pick.heroKey}>
                <span className='text-muted-foreground'>{pick.heroKey}</span>
                <span className='truncate'>{name}</span>
              </li>
            );
          })}
        </ul>
      )}
    </StreamSection>
  );
};

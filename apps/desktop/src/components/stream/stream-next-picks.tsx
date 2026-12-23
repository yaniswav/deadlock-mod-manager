import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import { StreamSection } from "./stream-section";

/** Skins waiting to go on at the next match, chat's winners included; each leaves once applied. */
export const StreamNextPicks = () => {
  const { t } = useTranslation();
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const picks = usePersistedStore((state) => state.ownSkinPicks);
  const localMods = usePersistedStore((state) => state.localMods);
  const pausesInMatchmaking = usePersistedStore(
    (state) => state.hotSwapMatchmakingGuard,
  );
  const own = picks.filter((pick) => pick.profileId === profileId);

  return (
    <StreamSection
      description={
        pausesInMatchmaking
          ? t("streamOverlay.nextPicks.matchmaking")
          : undefined
      }
      title={t("streamOverlay.nextPicks.title")}>
      {own.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.nextPicks.empty")}
        </p>
      ) : (
        <ul className='space-y-1.5 text-sm'>
          {own.map((pick) => {
            const mod = findLocalMod(localMods, pick.remoteId ?? undefined);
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

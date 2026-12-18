import { Button } from "@deadlock-mods/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import useUninstall from "@/hooks/use-uninstall";
import { usePersistedStore } from "@/lib/store";
import { installedNsfwSkins } from "@/lib/stream-overlay/readiness";
import type { LocalMod } from "@/types/mods";
import { StreamSection } from "./stream-section";

/** Rows name the hero only: the mod's name, author and image stay off stream. */
export const StreamSafeMode = () => {
  const { t } = useTranslation();
  const safe = usePersistedStore((state) => state.streamSafeMode);
  const setSafe = usePersistedStore((state) => state.setStreamSafeMode);
  const localMods = usePersistedStore((state) => state.localMods);
  const skins = useMemo(() => installedNsfwSkins(localMods), [localMods]);
  const { uninstall } = useUninstall();

  // The same reversible disable as the My Mods switch, game-running guard included.
  const disable = useMutation({
    networkMode: "always",
    mutationFn: async (mods: LocalMod[]) => {
      for (const mod of mods) {
        // Stops at a refused game-running prompt instead of asking per mod.
        if (!(await uninstall(mod, false))) return;
      }
    },
  });

  return (
    <StreamSection
      description={t("streamOverlay.safe.setupDescription")}
      details={[t("streamOverlay.safe.friendAlreadyOn")]}
      title={t("streamOverlay.safe.toggle")}>
      <SettingToggleRow
        checked={safe}
        compact
        id='stream-safe-mode-setup'
        onCheckedChange={setSafe}
        title={t("streamOverlay.safe.hold")}
      />
      {skins.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.safe.empty")}
        </p>
      ) : (
        <div className='space-y-2'>
          <ul className='divide-y rounded-md border'>
            {skins.map(({ hero, mod }) => (
              <li
                className='flex items-center justify-between gap-3 px-3 py-2 text-sm'
                key={mod.remoteId}>
                {hero
                  ? t("streamOverlay.safe.row", { hero })
                  : t("streamOverlay.safe.rowNoHero")}
                <Button
                  disabled={disable.isPending}
                  onClick={() => disable.mutate([mod])}
                  size='sm'
                  variant='outline'>
                  {t("streamOverlay.safe.disable")}
                </Button>
              </li>
            ))}
          </ul>
          <Button
            disabled={disable.isPending}
            onClick={() => disable.mutate(skins.map(({ mod }) => mod))}
            size='sm'
            variant='outline'>
            {t("streamOverlay.safe.disableAll", { count: skins.length })}
          </Button>
        </div>
      )}
    </StreamSection>
  );
};

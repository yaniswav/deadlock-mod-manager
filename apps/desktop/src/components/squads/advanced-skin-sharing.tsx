import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { SquadSharingToggles } from "./squad-sharing-toggles";

type AdvancedSkinSharingProps = {
  serverOrigin: string;
  /** Null while signed out. */
  steamId: string | null;
};

export const AdvancedSkinSharing = ({
  serverOrigin,
  steamId,
}: AdvancedSkinSharingProps) => {
  const { t } = useTranslation();
  const shareSkins = usePersistedStore((state) => state.shareSkins);
  const setShareSkins = usePersistedStore((state) => state.setShareSkins);
  const showWhenInGame = usePersistedStore((state) => state.showWhenInGame);
  const setShowWhenInGame = usePersistedStore(
    (state) => state.setShowWhenInGame,
  );

  return (
    <Section
      description={t("squads.advanced.yourSkinsDescription")}
      innerClassName='flex flex-col gap-4'
      title={t("squads.advanced.yourSkins")}>
      <SettingToggleRow
        checked={shareSkins}
        description={t("settings.shareSkinsDescription")}
        id='toggle-share-skins'
        onCheckedChange={setShareSkins}
        title={t("settings.shareSkins")}
      />
      {steamId !== null && (
        <SquadSharingToggles serverOrigin={serverOrigin} steamId={steamId} />
      )}
      <SettingToggleRow
        checked={showWhenInGame}
        description={t("settings.showWhenInGameDescription")}
        id='toggle-show-when-in-game'
        notes={
          <p className='text-muted-foreground text-xs'>
            {t("settings.showWhenInGameActivityHint")}
          </p>
        }
        onCheckedChange={setShowWhenInGame}
        title={t("settings.showWhenInGame")}
      />
    </Section>
  );
};

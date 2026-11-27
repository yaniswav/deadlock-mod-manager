import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { SquadSharingToggles } from "./squad-sharing-toggles";

type AdvancedPrivacyProps = {
  serverOrigin: string;
  /** Null while signed out. */
  steamId: string | null;
};

const SERVER_KNOWS = [
  "steamId",
  "name",
  "skins",
  "activity",
  "squads",
] as const;

export const AdvancedPrivacy = ({
  serverOrigin,
  steamId,
}: AdvancedPrivacyProps) => {
  const { t } = useTranslation();
  const shareSkins = usePersistedStore((state) => state.shareSkins);
  const setShareSkins = usePersistedStore((state) => state.setShareSkins);
  const showWhenInGame = usePersistedStore((state) => state.showWhenInGame);
  const setShowWhenInGame = usePersistedStore(
    (state) => state.setShowWhenInGame,
  );

  return (
    <Section
      innerClassName='flex flex-col gap-4'
      title={t("squads.advanced.privacy")}>
      <SettingToggleRow
        checked={shareSkins}
        description={t("settings.shareSkinsDescription")}
        id='toggle-share-skins'
        onCheckedChange={setShareSkins}
        title={t("settings.shareSkins")}
      />
      <SettingToggleRow
        checked={showWhenInGame}
        description={t("settings.showWhenInGameDescription")}
        id='toggle-show-when-in-game'
        onCheckedChange={setShowWhenInGame}
        title={t("settings.showWhenInGame")}
      />
      <p className='text-muted-foreground text-sm'>
        {t("settings.showWhenInGameActivityHint")}
      </p>
      {steamId !== null && (
        <SquadSharingToggles serverOrigin={serverOrigin} steamId={steamId} />
      )}
      <div className='space-y-1'>
        <p className='font-bold text-sm'>
          {t("squads.advanced.serverKnows", {
            host: new URL(serverOrigin).host,
          })}
        </p>
        <ul className='list-disc space-y-1 pl-5 text-muted-foreground text-sm'>
          {SERVER_KNOWS.map((item) => (
            <li key={item}>{t(`squads.advanced.known.${item}`)}</li>
          ))}
        </ul>
      </div>
    </Section>
  );
};

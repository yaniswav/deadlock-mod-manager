import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import {
  SettingRow,
  SettingToggleRow,
} from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import {
  isLaunchMissingSkins,
  isReceptionMode,
  LAUNCH_MISSING_SKINS,
  RECEPTION_MODES,
} from "@/lib/store/slices/sync-server";
import { FriendOverrides } from "./friend-overrides";

type AdvancedReceptionProps = {
  serverOrigin: string;
  signedIn: boolean;
};

export const AdvancedReception = ({
  serverOrigin,
  signedIn,
}: AdvancedReceptionProps) => {
  const { t } = useTranslation();
  const receptionDefault = usePersistedStore((state) => state.receptionDefault);
  const setReceptionDefault = usePersistedStore(
    (state) => state.setReceptionDefault,
  );
  const onlyWhenOnline = usePersistedStore((state) => state.onlyWhenOnline);
  const setOnlyWhenOnline = usePersistedStore(
    (state) => state.setOnlyWhenOnline,
  );
  const launchMissingSkins = usePersistedStore(
    (state) => state.launchMissingSkins,
  );
  const setLaunchMissingSkins = usePersistedStore(
    (state) => state.setLaunchMissingSkins,
  );

  return (
    <Section
      innerClassName='flex flex-col gap-4'
      title={t("squads.advanced.friendsSkins")}>
      <SettingRow title={t("squads.advanced.receptionDefault")}>
        <Select
          onValueChange={(value) => {
            if (isReceptionMode(value)) setReceptionDefault(value);
          }}
          value={receptionDefault ?? ""}>
          <SelectTrigger
            aria-label={t("squads.advanced.receptionDefault")}
            className='h-8 w-52 normal-case'>
            <SelectValue placeholder={t("squads.advanced.notChosen")} />
          </SelectTrigger>
          <SelectContent>
            {RECEPTION_MODES.map((mode) => (
              <SelectItem key={mode} value={mode}>
                {t(`squads.member.receptionOptions.${mode}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      {signedIn && receptionDefault !== null && (
        <FriendOverrides serverOrigin={serverOrigin} />
      )}
      <SettingToggleRow
        checked={onlyWhenOnline}
        description={t("squads.advanced.onlyWhenOnlineDescription")}
        id='toggle-squads-only-when-online'
        onCheckedChange={setOnlyWhenOnline}
        title={t("squads.advanced.onlyWhenOnline")}
      />
      <SettingRow title={t("squads.advanced.launchMissingSkins")}>
        <Select
          onValueChange={(value) => {
            if (isLaunchMissingSkins(value)) setLaunchMissingSkins(value);
          }}
          value={launchMissingSkins}>
          <SelectTrigger
            aria-label={t("squads.advanced.launchMissingSkins")}
            className='h-8 w-52 normal-case'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LAUNCH_MISSING_SKINS.map((choice) => (
              <SelectItem key={choice} value={choice}>
                {t(`squads.advanced.launchMissingOptions.${choice}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
    </Section>
  );
};

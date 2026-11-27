import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import {
  isReceptionMode,
  RECEPTION_MODES,
} from "@/lib/store/slices/sync-server";
import { FriendOverrides } from "./friend-overrides";

const DEFAULT_SELECT_ID = "squads-reception-default";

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
  const allowNsfw = usePersistedStore((state) => state.allowNsfwFromSquads);
  const setAllowNsfw = usePersistedStore(
    (state) => state.setAllowNsfwFromSquads,
  );

  return (
    <section className='flex flex-col gap-4'>
      <h3 className='font-bold text-sm'>{t("squads.advanced.friendsSkins")}</h3>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Label htmlFor={DEFAULT_SELECT_ID}>
          {t("squads.advanced.receptionDefault")}
        </Label>
        <Select
          onValueChange={(value) => {
            if (isReceptionMode(value)) setReceptionDefault(value);
          }}
          value={receptionDefault ?? ""}>
          <SelectTrigger className='h-8 w-52' id={DEFAULT_SELECT_ID}>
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
      </div>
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
      <SettingToggleRow
        checked={allowNsfw}
        description={t("settings.allowNsfwFromSquadsDescription")}
        id='toggle-allow-nsfw-from-squads'
        onCheckedChange={setAllowNsfw}
        title={t("settings.allowNsfwFromSquads")}
      />
    </section>
  );
};

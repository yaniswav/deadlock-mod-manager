import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { RefusedSkins } from "./refused-skins";

export const AdvancedContent = () => {
  const { t } = useTranslation();
  const allowNsfw = usePersistedStore((state) => state.allowNsfwFromSquads);
  const setAllowNsfw = usePersistedStore(
    (state) => state.setAllowNsfwFromSquads,
  );

  return (
    <Section
      innerClassName='flex flex-col gap-4'
      title={t("squads.advanced.content")}>
      <SettingToggleRow
        checked={allowNsfw}
        description={t("settings.allowNsfwFromSquadsDescription")}
        id='toggle-allow-nsfw-from-squads'
        onCheckedChange={setAllowNsfw}
        title={t("settings.allowNsfwFromSquads")}
      />
      <RefusedSkins />
    </Section>
  );
};

import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { usePersistedStore } from "@/lib/store";
import { MainHeroesPicker } from "./main-heroes-picker";

export const AdvancedMainHeroes = ({ steamId }: { steamId: string | null }) => {
  const { t } = useTranslation();
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const setMainHeroes = usePersistedStore((state) => state.setMainHeroes);

  return (
    <Section
      description={t("squads.advanced.mainHeroesDescription")}
      title={t("squads.advanced.mainHeroes")}>
      <MainHeroesPicker
        onChange={setMainHeroes}
        steamId={steamId}
        value={mainHeroes}
      />
    </Section>
  );
};

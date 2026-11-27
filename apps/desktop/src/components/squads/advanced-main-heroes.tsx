import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { usePersistedStore } from "@/lib/store";
import { MainHeroesPicker } from "./main-heroes-picker";

export const AdvancedMainHeroes = ({ steamId }: { steamId: string | null }) => {
  const { t } = useTranslation();
  const mainHeroes = usePersistedStore((state) => state.mainHeroes);
  const mainPriorities = usePersistedStore((state) => state.mainPriorities);
  const setMainHeroes = usePersistedStore((state) => state.setMainHeroes);

  return (
    <Section
      description={t("squads.advanced.mainHeroesScope")}
      title={t("squads.advanced.mainHeroes")}>
      <MainHeroesPicker
        onChange={(roster) => setMainHeroes(roster.heroes, roster.priorities)}
        steamId={steamId}
        value={{ heroes: mainHeroes, priorities: mainPriorities }}
      />
    </Section>
  );
};

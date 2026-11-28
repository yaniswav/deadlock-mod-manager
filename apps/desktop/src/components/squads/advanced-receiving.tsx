import { useTranslation } from "react-i18next";
import { AdvancedGroup } from "./advanced-group";
import { AdvancedReception } from "./advanced-reception";
import { RefusedSkins } from "./refused-skins";

export const AdvancedReceiving = () => {
  const { t } = useTranslation();

  return (
    <AdvancedGroup
      description={t("squads.advanced.receiving.description")}
      id='squads-advanced-receiving'
      title={t("squads.advanced.receiving.title")}>
      <AdvancedReception />
      <RefusedSkins />
    </AdvancedGroup>
  );
};

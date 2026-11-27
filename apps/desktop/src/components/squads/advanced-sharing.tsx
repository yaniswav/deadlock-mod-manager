import { useTranslation } from "react-i18next";
import { AdvancedGroup } from "./advanced-group";
import { AdvancedMainHeroes } from "./advanced-main-heroes";
import { AdvancedSkinSharing } from "./advanced-skin-sharing";

type AdvancedSharingProps = {
  serverOrigin: string;
  /** Null while signed out. */
  steamId: string | null;
};

export const AdvancedSharing = ({
  serverOrigin,
  steamId,
}: AdvancedSharingProps) => {
  const { t } = useTranslation();

  return (
    <AdvancedGroup
      description={t("squads.advanced.sharing.description")}
      id='squads-advanced-sharing'
      title={t("squads.advanced.sharing.title")}>
      <AdvancedSkinSharing serverOrigin={serverOrigin} steamId={steamId} />
      <AdvancedMainHeroes steamId={steamId} />
    </AdvancedGroup>
  );
};

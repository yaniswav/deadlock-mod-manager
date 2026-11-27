import { useTranslation } from "react-i18next";
import { AdvancedExceptions } from "./advanced-exceptions";
import { AdvancedGroup } from "./advanced-group";
import { AdvancedReception } from "./advanced-reception";

type AdvancedReceivingProps = {
  serverOrigin: string;
  signedIn: boolean;
};

export const AdvancedReceiving = ({
  serverOrigin,
  signedIn,
}: AdvancedReceivingProps) => {
  const { t } = useTranslation();

  return (
    <AdvancedGroup
      description={t("squads.advanced.receiving.description")}
      id='squads-advanced-receiving'
      title={t("squads.advanced.receiving.title")}>
      <AdvancedReception />
      <AdvancedExceptions serverOrigin={serverOrigin} signedIn={signedIn} />
    </AdvancedGroup>
  );
};

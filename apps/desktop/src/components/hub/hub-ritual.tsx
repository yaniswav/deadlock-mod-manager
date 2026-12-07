import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LivePanel } from "@/components/stats/live-parts";

/** The way into the player's yearly recap. */
export const HubRitual = () => {
  const { t } = useTranslation();
  return (
    <LivePanel
      action={
        <Button asChild>
          <Link to='/ritual'>{t("ritual.open")}</Link>
        </Button>
      }
      description={t("ritual.hubLine")}
      title={t("ritual.title")}>
      {null}
    </LivePanel>
  );
};

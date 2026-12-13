import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LivePanel } from "@/components/stats/live-parts";
import { COMPANION_PATH } from "@/lib/hub/hub-view";

/** The Live tab's pointer to Companion, which holds the match advice. */
export const CompanionLiveLink = () => {
  const { t } = useTranslation();
  return (
    <LivePanel
      action={
        <Button asChild size='sm' variant='outline'>
          <Link to={COMPANION_PATH}>{t("companion.liveLink.open")}</Link>
        </Button>
      }
      description={t("companion.liveLink.description")}
      title={t("companion.liveLink.title")}>
      {null}
    </LivePanel>
  );
};

import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSyncServerInfo } from "@/lib/sync/use-sync-auth";
import { ReportBugDialog } from "./report-bug-dialog";

type ReportBugButtonProps = {
  serverOrigin: string;
  diagnostics: string;
};

export const ReportBugButton = ({
  serverOrigin,
  diagnostics,
}: ReportBugButtonProps) => {
  const { t } = useTranslation();
  const info = useSyncServerInfo(serverOrigin);
  const [open, setOpen] = useState(false);
  if (info.data?.status !== "ok" || !info.data.bugReports) return null;

  return (
    <>
      <Button onClick={() => setOpen(true)} size='sm' variant='ghost'>
        {t("squads.bugReport.open")}
      </Button>
      {/* Mounted only while open, so each opening reads a fresh log. */}
      {open && (
        <ReportBugDialog
          diagnostics={diagnostics}
          onOpenChange={setOpen}
          open
          serverOrigin={serverOrigin}
        />
      )}
    </>
  );
};

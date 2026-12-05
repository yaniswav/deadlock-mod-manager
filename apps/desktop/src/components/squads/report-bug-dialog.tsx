import {
  createBugReportInputSchema,
  MAX_BUG_REPORT_DESCRIPTION_LENGTH,
} from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deadlock-mods/ui/components/dialog";
import { Label } from "@deadlock-mods/ui/components/label";
import { Textarea } from "@deadlock-mods/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { platform } from "@tauri-apps/plugin-os";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { buildBugReport } from "@/lib/squads/bug-report";
import { useSendBugReport } from "@/lib/squads/use-squads";

const logger = createLogger("squads");
const DESCRIPTION_ID = "report-bug-description";
/** Enough of the app log's tail to find the latest Squads lines. */
const LOG_TAIL_CHARS = 200_000;

const readReportContext = async () => {
  const [log, appVersion] = await Promise.all([
    invoke<string>("get_logs_for_ai", {
      maxChars: LOG_TAIL_CHARS,
      logSource: "dmm",
    }).catch((error) => {
      logger.withError(error).warn("No app log for the bug report");
      return "";
    }),
    getVersion(),
  ]);
  return { log, appVersion, os: platform() };
};

type ReportBugDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverOrigin: string;
  /** Status enums and counts that describe the Squads state, one `key=value` per line. */
  diagnostics: string;
};

export const ReportBugDialog = ({
  open,
  onOpenChange,
  serverOrigin,
  diagnostics,
}: ReportBugDialogProps) => {
  const { t } = useTranslation();
  const send = useSendBugReport(serverOrigin);
  const [description, setDescription] = useState("");
  const context = useQuery({
    queryKey: ["squads", "bug-report-context"],
    queryFn: readReportContext,
    enabled: open,
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
  });

  const report = context.data
    ? buildBugReport({
        ...context.data,
        description,
        diagnostics,
        serverOrigin,
      })
    : null;
  const input = createBugReportInputSchema.safeParse(report);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t("squads.bugReport.title")}</DialogTitle>
          <DialogDescription>
            {t("squads.bugReport.description", {
              host: new URL(serverOrigin).host,
            })}
          </DialogDescription>
        </DialogHeader>
        <form
          className='space-y-4'
          onSubmit={(event) => {
            event.preventDefault();
            if (!input.success) return;
            send.mutate(input.data, {
              onSuccess: () => {
                setDescription("");
                onOpenChange(false);
              },
            });
          }}>
          <div className='space-y-2'>
            <Label htmlFor={DESCRIPTION_ID}>
              {t("squads.bugReport.descriptionLabel")}
            </Label>
            <Textarea
              id={DESCRIPTION_ID}
              maxLength={MAX_BUG_REPORT_DESCRIPTION_LENGTH}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("squads.bugReport.descriptionPlaceholder")}
              rows={5}
              value={description}
            />
          </div>
          <div className='space-y-2'>
            <p className='font-medium text-sm'>
              {t("squads.bugReport.previewLabel")}
            </p>
            <pre className='max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md border bg-muted/40 p-3 font-mono text-xs'>
              {report === null
                ? t("squads.bugReport.loadingLogs")
                : JSON.stringify(input.success ? input.data : report, null, 2)}
            </pre>
          </div>
          <DialogFooter>
            <Button
              onClick={() => onOpenChange(false)}
              type='button'
              variant='outline'>
              {t("squads.bugReport.cancel")}
            </Button>
            <Button disabled={!input.success || send.isPending} type='submit'>
              {t(
                send.isPending
                  ? "squads.bugReport.sending"
                  : "squads.bugReport.send",
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

import { Button } from "@deadlock-mods/ui/components/button";
import { Check, Copy } from "@deadlock-mods/ui/icons";
import { useMutation } from "@tanstack/react-query";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";

const logger = createLogger("smart-builds");
const COPIED_SHOWN_MS = 2000;

/** A community build's id with a button that copies it for the in-game build browser. */
export const CopyBuildId = ({ id }: { id: number }) => {
  const { t } = useTranslation();
  const copy = useMutation({
    mutationFn: (buildId: number) => writeText(String(buildId)),
    meta: { skipGlobalErrorHandler: true },
    onError: (error) => {
      logger.withError(error).warn("Failed to copy the build ID");
    },
  });
  const { isSuccess: copied, reset: resetCopy } = copy;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(resetCopy, COPIED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [copied, resetCopy]);

  return (
    <div className='flex flex-col items-end gap-1'>
      <div className='flex items-center gap-2'>
        <span className='font-mono text-sm'>
          {t("smartBuilds.build.id", { id })}
        </span>
        <Button
          disabled={copy.isPending}
          onClick={() => copy.mutate(id)}
          size='sm'
          variant='outline'>
          {copied ? (
            <Check aria-hidden className='h-3.5 w-3.5' />
          ) : (
            <Copy aria-hidden className='h-3.5 w-3.5' />
          )}
          {copied ? t("smartBuilds.build.copied") : t("smartBuilds.build.copy")}
        </Button>
        <span className='sr-only' role='status'>
          {copied ? t("smartBuilds.build.copied") : ""}
        </span>
      </div>
      {copy.isError && (
        <p className='text-destructive text-xs' role='alert'>
          {t("smartBuilds.build.copyFailed")}
        </p>
      )}
    </div>
  );
};

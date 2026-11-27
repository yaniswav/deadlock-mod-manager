import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { syncServerStatus } from "@/lib/sync/server-status";
import { useSyncServerInfo } from "@/lib/sync/use-sync-auth";

export const ServerStatus = ({ serverOrigin }: { serverOrigin: string }) => {
  const { t } = useTranslation();
  const check = useSyncServerInfo(serverOrigin);
  const status = syncServerStatus(check);
  const protocol = check.data?.status === "ok" ? check.data.protocol : null;
  const failed = status !== "checking" && status !== "connected";

  return (
    <div className='flex items-center gap-3' role='status'>
      <p
        className={
          failed ? "text-destructive text-sm" : "text-muted-foreground text-sm"
        }>
        {t(`squads.server.${status}`)}
        {protocol !== null && (
          <span className='ml-2 text-xs'>
            {t("squads.server.protocol", { protocol })}
          </span>
        )}
      </p>
      {failed && (
        <Button
          disabled={check.isFetching}
          onClick={() => void check.refetch()}
          size='sm'
          variant='outline'>
          {t("squads.server.recheck")}
        </Button>
      )}
    </div>
  );
};

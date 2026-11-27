import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChangeSyncServer } from "@/lib/squads/use-change-sync-server";
import { useSquadsSignOut } from "@/lib/squads/use-squads";
import { syncServerHost } from "@/lib/sync/server-url";
import { ConfirmSquadActionDialog } from "./confirm-squad-action-dialog";
import { ServerStatus } from "./server-status";

type AdvancedServerProps = {
  serverOrigin: string;
  signedIn: boolean;
};

export const AdvancedServer = ({
  serverOrigin,
  signedIn,
}: AdvancedServerProps) => {
  const { t } = useTranslation();
  const signOut = useSquadsSignOut();
  const changeServer = useChangeSyncServer();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='font-bold text-sm'>{t("squads.advanced.server")}</h3>
      <p className='break-all font-mono text-sm'>{serverOrigin}</p>
      <ServerStatus serverOrigin={serverOrigin} />
      <div className='flex flex-wrap gap-2'>
        <Button
          disabled={changeServer.isPending}
          onClick={() => setConfirmOpen(true)}
          size='sm'
          variant='outline'>
          {t("squads.advanced.changeServer")}
        </Button>
        {signedIn && (
          <Button
            onClick={() => void signOut(serverOrigin)}
            size='sm'
            variant='outline'>
            {t("squads.account.signOut")}
          </Button>
        )}
      </div>
      <ConfirmSquadActionDialog
        actionLabel={t("squads.advanced.changeServerAction")}
        description={t("squads.advanced.changeServerDescription")}
        onConfirm={() => changeServer.mutate(null)}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        title={t("squads.advanced.changeServerTitle", {
          host: syncServerHost(serverOrigin) ?? serverOrigin,
        })}
      />
    </section>
  );
};

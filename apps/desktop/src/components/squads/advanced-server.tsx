import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { useChangeSyncServer } from "@/lib/squads/use-change-sync-server";
import { useSquadsSignOut } from "@/lib/squads/use-squads";
import { syncServerHost } from "@/lib/sync/server-url";
import { ConfirmSquadActionDialog } from "./confirm-squad-action-dialog";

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
    <Section
      description={<span className='break-all font-mono'>{serverOrigin}</span>}
      innerClassName='flex flex-wrap gap-2'
      title={t("squads.advanced.server")}>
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
    </Section>
  );
};

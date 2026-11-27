import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Section from "@/components/settings/section";
import { useChangeSyncServer } from "@/lib/squads/use-change-sync-server";
import { useSquadsSignOut } from "@/lib/squads/use-squads";
import { syncServerHost } from "@/lib/sync/server-url";
import { cn } from "@/lib/utils";
import { ConfirmSquadActionDialog } from "./confirm-squad-action-dialog";

type AdvancedServerProps = {
  serverOrigin: string;
  signedIn: boolean;
};

const SERVER_KNOWS = [
  "steamId",
  "name",
  "skins",
  "activity",
  "squads",
] as const;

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
      className={cn(!signedIn && "xl:col-span-2")}
      description={<span className='break-all font-mono'>{serverOrigin}</span>}
      innerClassName='flex flex-1 flex-col gap-4'
      title={t("squads.advanced.server")}>
      <div className='space-y-1'>
        <p className='font-bold text-sm'>
          {t("squads.advanced.serverKnows", {
            host: new URL(serverOrigin).host,
          })}
        </p>
        <ul className='list-disc space-y-1 pl-5 text-muted-foreground text-sm'>
          {SERVER_KNOWS.map((item) => (
            <li key={item}>{t(`squads.advanced.known.${item}`)}</li>
          ))}
        </ul>
      </div>
      <div className='mt-auto flex flex-wrap justify-end gap-2 border-border/30 border-t pt-4'>
        {signedIn && (
          <Button
            id='squads-sign-out'
            onClick={() => void signOut(serverOrigin)}
            size='sm'
            variant='outline'>
            {t("squads.account.signOut")}
          </Button>
        )}
        <Button
          className='text-muted-foreground'
          disabled={changeServer.isPending}
          id='squads-change-server'
          onClick={() => setConfirmOpen(true)}
          size='sm'
          variant='ghost'>
          {t("squads.advanced.changeServer")}
        </Button>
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
    </Section>
  );
};

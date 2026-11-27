import { useTranslation } from "react-i18next";
import { JoinLinkDialog } from "@/components/squads/join-link-dialog";
import { SquadsServer } from "@/components/squads/squads-server";
import { SquadsSetup } from "@/components/squads/squads-setup";
import PageTitle from "@/components/shared/page-title";
import { usePersistedStore } from "@/lib/store";
import { syncServerHost } from "@/lib/sync/server-url";

const Squads = () => {
  const { t } = useTranslation();
  const serverOrigin = usePersistedStore((state) => state.syncServerUrl);

  return (
    <div className='flex h-full min-h-0 w-full flex-col overflow-y-auto px-4 pb-8'>
      <PageTitle
        subtitle={t("squads.page.subtitle")}
        title={t("squads.page.title")}
      />
      <div className='mt-4 flex max-w-3xl flex-col gap-4'>
        {serverOrigin === null || syncServerHost(serverOrigin) === null ? (
          <SquadsSetup savedAddressInvalid={serverOrigin !== null} />
        ) : (
          <SquadsServer key={serverOrigin} serverOrigin={serverOrigin} />
        )}
      </div>
      <JoinLinkDialog />
    </div>
  );
};

export default Squads;

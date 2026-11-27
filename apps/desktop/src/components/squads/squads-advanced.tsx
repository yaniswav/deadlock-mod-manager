import { Button } from "@deadlock-mods/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { CaretDownIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { AdvancedDisplayName } from "./advanced-display-name";
import { AdvancedPrivacy } from "./advanced-privacy";
import { AdvancedReception } from "./advanced-reception";
import { AdvancedServer } from "./advanced-server";
import { RefusedSkins } from "./refused-skins";

type SquadsAdvancedProps = {
  serverOrigin: string;
  /** Null while signed out. */
  steamId: string | null;
};

export const SquadsAdvanced = ({
  serverOrigin,
  steamId,
}: SquadsAdvancedProps) => {
  const { t } = useTranslation();

  return (
    <Collapsible className='group rounded-lg border'>
      <CollapsibleTrigger asChild>
        <Button className='w-full justify-between' variant='ghost'>
          {t("squads.advanced.title")}
          <CaretDownIcon className='transition-transform group-data-[state=open]:rotate-180' />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className='flex flex-col gap-6 border-t p-4'>
        <AdvancedServer
          serverOrigin={serverOrigin}
          signedIn={steamId !== null}
        />
        {steamId !== null && (
          <AdvancedDisplayName serverOrigin={serverOrigin} />
        )}
        <AdvancedReception
          serverOrigin={serverOrigin}
          signedIn={steamId !== null}
        />
        <RefusedSkins />
        <AdvancedPrivacy serverOrigin={serverOrigin} steamId={steamId} />
      </CollapsibleContent>
    </Collapsible>
  );
};

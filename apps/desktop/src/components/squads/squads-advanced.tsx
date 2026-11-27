import { Button } from "@deadlock-mods/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { CaretDownIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { AdvancedContent } from "./advanced-content";
import { AdvancedDisplayName } from "./advanced-display-name";
import { AdvancedMainHeroes } from "./advanced-main-heroes";
import { AdvancedPrivacy } from "./advanced-privacy";
import { AdvancedReception } from "./advanced-reception";
import { AdvancedServer } from "./advanced-server";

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
    <Collapsible className='group mt-2 flex flex-col gap-3'>
      <h2>
        <CollapsibleTrigger asChild>
          <Button className='-ml-3 gap-2 font-semibold' variant='ghost'>
            {t("squads.advanced.title")}
            <CaretDownIcon className='transition-transform group-data-[state=open]:rotate-180' />
          </Button>
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent>
        <div className='grid gap-4 xl:grid-cols-2'>
          <AdvancedServer
            serverOrigin={serverOrigin}
            signedIn={steamId !== null}
          />
          {steamId !== null && (
            <AdvancedDisplayName serverOrigin={serverOrigin} />
          )}
          <AdvancedMainHeroes steamId={steamId} />
          <AdvancedReception
            serverOrigin={serverOrigin}
            signedIn={steamId !== null}
          />
          <AdvancedContent />
          <AdvancedPrivacy serverOrigin={serverOrigin} steamId={steamId} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

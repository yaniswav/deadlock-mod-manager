import { Button } from "@deadlock-mods/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";

type StreamDetailsProps = {
  lines: readonly string[];
  /** Says what the disclosure opens when several share a screen. */
  label?: string;
};

/** Menu paths and edge cases, folded away until asked for. */
export const StreamDetails = ({ lines, label }: StreamDetailsProps) => {
  const { t } = useTranslation();
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button
          className='group -ml-2 gap-1 text-muted-foreground hover:text-foreground'
          size='sm'
          variant='ghost'>
          <CaretRightIcon
            aria-hidden
            className='size-3 group-data-[state=open]:hidden'
          />
          <CaretDownIcon
            aria-hidden
            className='hidden size-3 group-data-[state=open]:block'
          />
          {label ?? t("streamOverlay.details")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className='space-y-1.5 pt-1 text-muted-foreground text-xs'>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
};

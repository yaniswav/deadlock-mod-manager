import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { CaretDownIcon } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { SetupSummary } from "./use-setup-summaries";

type StreamSetupSectionProps = {
  title: string;
  summary: SetupSummary;
  /** The step's number or tick; the rows under More options have none. */
  marker?: ReactNode;
  open: boolean;
  /** Changes with every request, so asking for an open section scrolls back to it. */
  request: object;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

export const StreamSetupSection = ({
  title,
  summary,
  marker,
  open,
  request,
  onOpenChange,
  children,
}: StreamSetupSectionProps) => {
  const ref = useRef<HTMLButtonElement>(null);
  // A pill or the Live checklist can open a section that is off screen; the
  // scroll margin brings some of its content along with the title.
  useEffect(() => {
    if (!open) return;
    // The section that just folded leaves the page only after this effect.
    const frame = requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [open, request]);
  const Heading = marker ? "h2" : "h3";

  return (
    <Collapsible
      className={cn(marker && "rounded-lg border bg-card")}
      onOpenChange={onOpenChange}
      open={open}>
      <Heading>
        <CollapsibleTrigger
          className='group flex w-full scroll-mb-72 items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors hover:bg-muted/40'
          ref={ref}>
          {marker}
          <span
            className={cn(
              "shrink-0",
              marker ? "font-semibold" : "font-medium text-sm",
            )}>
            {title}
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-right font-normal text-sm",
              summary.warn ? "text-amber-500" : "text-muted-foreground",
            )}>
            {summary.text}
          </span>
          <CaretDownIcon
            aria-hidden
            className='size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180'
          />
        </CollapsibleTrigger>
      </Heading>
      <CollapsibleContent
        className={cn("pt-1 pr-4 pb-4", marker ? "pl-14" : "pl-4")}>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
};

import { Button } from "@deadlock-mods/ui/components/button";
import { cn } from "@/lib/utils";
import { ReadyToneIcon } from "./ready-tone-icon";
import type { ReadyCheck } from "./squads-ready-card-types";

export const SquadsReadyCardCheck = ({
  check,
}: {
  check: Omit<ReadyCheck, "id">;
}) => {
  return (
    <li
      className={cn(
        "flex gap-2.5",
        check.action ? "items-start" : "items-center",
      )}>
      <ReadyToneIcon className='size-[18px]' tone={check.tone} />
      <div className='flex min-w-0 flex-1 flex-col gap-px'>
        <p className='font-semibold text-[13px] leading-[17px]'>
          {check.title}
        </p>
        {check.detail && (
          <p className='text-muted-foreground text-xs'>{check.detail}</p>
        )}
        {check.action && (
          <Button
            className='h-auto self-start py-1 font-semibold text-[13px] leading-[17px]'
            disabled={check.action.disabled}
            onClick={check.action.onClick}
            size='no-padding'
            variant='text'>
            {check.action.label}
          </Button>
        )}
      </div>
    </li>
  );
};

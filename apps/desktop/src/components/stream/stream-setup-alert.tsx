import { Button } from "@deadlock-mods/ui/components/button";

type StreamSetupAlertProps = {
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
};

export const StreamSetupAlert = ({
  title,
  detail,
  action,
}: StreamSetupAlertProps) => (
  <div className='flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/50 bg-card px-4 py-3'>
    <div className='min-w-0 flex-1'>
      <p className='font-semibold text-amber-500'>{title}</p>
      {detail && <p className='text-muted-foreground text-sm'>{detail}</p>}
    </div>
    {action && (
      <Button onClick={action.onClick} variant='outline'>
        {action.label}
      </Button>
    )}
  </div>
);

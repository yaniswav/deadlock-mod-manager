import { TabsTrigger } from "@deadlock-mods/ui/components/tabs";
import type { ComponentProps, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type SettingsNavItemProps = {
  value: string;
  icon: ElementType<{ className?: string }>;
  label: string;
  /** Shown at the end of the row, such as a state icon. */
  status?: ReactNode;
} & ComponentProps<typeof TabsTrigger>;

export const SettingsNavItem = ({
  value,
  icon: Icon,
  label,
  status,
  ...trigger
}: SettingsNavItemProps) => (
  <TabsTrigger
    {...trigger}
    className={cn(
      "relative h-10 w-full justify-start gap-3 rounded-md px-3 py-2 font-medium text-sm",
      "text-muted-foreground transition-colors",
      "data-[state=inactive]:hover:bg-muted/50 data-[state=inactive]:hover:text-foreground",
      "data-[state=active]:bg-primary/10 data-[state=active]:text-foreground",
      "data-[state=active]:before:absolute data-[state=active]:before:left-0 data-[state=active]:before:top-1/2 data-[state=active]:before:h-5 data-[state=active]:before:w-[2px] data-[state=active]:before:-translate-y-1/2 data-[state=active]:before:rounded-r-full data-[state=active]:before:bg-primary",
    )}
    value={value}>
    <Icon className='h-4 w-4 shrink-0' />
    <span className='min-w-0 flex-1 truncate text-left'>{label}</span>
    {status}
  </TabsTrigger>
);

export const SettingsNavGroup = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className='flex flex-col gap-0.5'>
    <p className='px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70'>
      {label}
    </p>
    {children}
  </div>
);

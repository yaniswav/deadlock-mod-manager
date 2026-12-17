import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StreamDetails } from "./stream-details";

type StreamSectionProps = {
  title: string;
  description?: string;
  /** Menu paths and edge cases, shown behind a disclosure. */
  details?: readonly string[];
  detailsLabel?: string;
  className?: string;
  children: ReactNode;
};

export const StreamSection = ({
  title,
  description,
  details,
  detailsLabel,
  className,
  children,
}: StreamSectionProps) => (
  <section className={cn("space-y-3 rounded-lg border bg-card p-4", className)}>
    <div className='space-y-1'>
      <h2 className='font-semibold'>{title}</h2>
      {description && (
        <p className='text-muted-foreground text-sm'>{description}</p>
      )}
      {details && <StreamDetails label={detailsLabel} lines={details} />}
    </div>
    {children}
  </section>
);

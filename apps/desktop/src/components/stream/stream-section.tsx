import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StreamSectionProps = {
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
};

export const StreamSection = ({
  title,
  description,
  className,
  children,
}: StreamSectionProps) => (
  <section className={cn("space-y-3 rounded-lg border bg-card p-4", className)}>
    <div className='space-y-1'>
      <h2 className='font-semibold'>{title}</h2>
      {description && (
        <p className='text-muted-foreground text-sm'>{description}</p>
      )}
    </div>
    {children}
  </section>
);

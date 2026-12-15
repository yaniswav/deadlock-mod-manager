import type { ReactNode } from "react";

type StreamSectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export const StreamSection = ({
  title,
  description,
  children,
}: StreamSectionProps) => (
  <section className='space-y-3 rounded-lg border bg-card p-4'>
    <div className='space-y-1'>
      <h2 className='font-semibold'>{title}</h2>
      {description && (
        <p className='text-muted-foreground text-sm'>{description}</p>
      )}
    </div>
    {children}
  </section>
);

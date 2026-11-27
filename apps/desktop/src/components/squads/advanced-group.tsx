import type { ReactNode } from "react";

type AdvancedGroupProps = {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
};

export const AdvancedGroup = ({
  id,
  title,
  description,
  children,
}: AdvancedGroupProps) => (
  <section aria-labelledby={id} className='flex flex-col gap-3'>
    <div className='flex flex-col gap-0.5'>
      <h3 className='font-semibold text-xl' id={id}>
        {title}
      </h3>
      <p className='text-muted-foreground text-sm'>{description}</p>
    </div>
    <div className='grid gap-4 xl:grid-cols-2'>{children}</div>
  </section>
);

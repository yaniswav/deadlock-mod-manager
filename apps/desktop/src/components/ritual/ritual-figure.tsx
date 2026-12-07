/** A large number with what it counts, the unit of every chapter. */
export const RitualFigure = ({
  value,
  label,
}: {
  value: string;
  label: string;
}) => (
  <div className='flex flex-col gap-1 border-primary/40 border-l pl-4'>
    <span className='font-bold font-primary text-5xl tabular-nums leading-none'>
      {value}
    </span>
    <span className='text-muted-foreground text-sm'>{label}</span>
  </div>
);

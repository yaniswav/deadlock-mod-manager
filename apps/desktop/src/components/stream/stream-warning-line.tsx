import { WarningCircleIcon } from "@phosphor-icons/react";

export const StreamWarningLine = ({ text }: { text: string }) => (
  <span className='flex items-start gap-1.5 text-amber-500 text-sm'>
    <WarningCircleIcon aria-hidden className='mt-0.5 size-4 shrink-0' />
    {text}
  </span>
);

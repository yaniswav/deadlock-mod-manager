import type { ReactNode } from "react";
import { StreamDetails } from "./stream-details";

type StreamSetupPartProps = {
  /** Left out where the Setup section around it already says it. */
  title?: string;
  description?: string;
  /** Menu paths and edge cases, shown behind a disclosure. */
  details?: readonly string[];
  children?: ReactNode;
};

/** A StreamSection without its frame, for inside a Setup section. */
export const StreamSetupPart = ({
  title,
  description,
  details,
  children,
}: StreamSetupPartProps) => (
  <div className='space-y-3'>
    {(title || description || details) && (
      <div className='space-y-1'>
        {title && <h3 className='font-medium text-sm'>{title}</h3>}
        {description && (
          <p className='text-muted-foreground text-sm'>{description}</p>
        )}
        {details && <StreamDetails lines={details} />}
      </div>
    )}
    {children}
  </div>
);

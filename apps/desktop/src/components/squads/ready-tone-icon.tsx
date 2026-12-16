import {
  CheckCircleIcon,
  CircleNotchIcon,
  InfoIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ReadyTone } from "./squads-ready-card-types";

const TONE_ICON = {
  ok: CheckCircleIcon,
  info: InfoIcon,
  warn: WarningCircleIcon,
  busy: CircleNotchIcon,
} satisfies Record<ReadyTone, typeof InfoIcon>;

const TONE_CLASS = {
  ok: "text-signal-good",
  info: "text-muted-foreground",
  warn: "text-signal-fair",
  busy: "animate-spin text-muted-foreground",
} satisfies Record<ReadyTone, string>;

type ReadyToneIconProps = {
  tone: ReadyTone;
  className?: string;
  /** Announced instead of hidden when the icon is the only state cue. */
  label?: string;
};

export const ReadyToneIcon = ({
  tone,
  className,
  label,
}: ReadyToneIconProps) => {
  const Icon = TONE_ICON[tone];
  return (
    <Icon
      aria-hidden={label === undefined}
      aria-label={label}
      className={cn("shrink-0", TONE_CLASS[tone], className)}
      role={label === undefined ? undefined : "img"}
    />
  );
};

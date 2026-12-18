import { Button } from "@deadlock-mods/ui/components/button";
import { Switch } from "@deadlock-mods/ui/components/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@deadlock-mods/ui/components/tooltip";
import {
  BroadcastIcon,
  ChatsCircleIcon,
  GameControllerIcon,
  MonitorPlayIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { ReadyToneIcon } from "@/components/squads/ready-tone-icon";
import { usePersistedStore } from "@/lib/store";
import type { StreamReadyRow } from "@/lib/stream-overlay/readiness";
import {
  pillRow,
  STREAM_PILLS,
  type StreamPill,
  toneOf,
} from "@/lib/stream-overlay/stream-steps";
import { cancelVoteWithUndo } from "@/lib/stream-overlay/vote-queue-actions";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

const PILL_ICON = {
  overlay: BroadcastIcon,
  chat: ChatsCircleIcon,
  obs: MonitorPlayIcon,
  game: GameControllerIcon,
  safe: ShieldCheckIcon,
} satisfies Record<StreamPill, typeof BroadcastIcon>;

type StreamStatusBarProps = {
  rows: readonly StreamReadyRow[];
  checkOf: ReturnType<typeof useStreamReadyRows>["checkOf"];
  onOpen: (pill: StreamPill) => void;
};

/** The overlay switch and one state pill per part of the set-up. */
export const StreamStatusBar = ({
  rows,
  checkOf,
  onOpen,
}: StreamStatusBarProps) => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const setEnabled = usePersistedStore(
    (state) => state.setStreamOverlayEnabled,
  );

  const toggle = (on: boolean) => {
    const { vote } = useStreamVote.getState();
    if (!on && vote) cancelVoteWithUndo(vote, t, { turnOff: true });
    else setEnabled(on);
  };

  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card px-4 py-2.5'>
      <label
        className='flex items-center gap-2 font-semibold text-sm'
        htmlFor='stream-overlay-enabled'>
        <Switch
          checked={enabled}
          id='stream-overlay-enabled'
          onCheckedChange={toggle}
        />
        {t("streamOverlay.enable.title")}
      </label>
      <div className='h-5 w-px bg-border' />
      <ul className='flex flex-wrap items-center gap-1'>
        {STREAM_PILLS.map((pill) => {
          const row = pillRow(rows, pill);
          const tone = row === null ? "info" : toneOf(row.state);
          const PillIcon = PILL_ICON[pill];
          const label = t(`streamOverlay.pills.${pill}`);
          const reason =
            row === null
              ? t("streamOverlay.pills.state.off")
              : row.state === "ok"
                ? t("streamOverlay.pills.state.ok")
                : checkOf(row).title;
          return (
            <li key={pill}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    aria-label={t("streamOverlay.pills.aria", {
                      pill: label,
                      state: reason,
                    })}
                    className='h-8 gap-1.5 px-2.5'
                    onClick={() => onOpen(pill)}
                    size='sm'
                    variant='ghost'>
                    <PillIcon
                      aria-hidden
                      className='size-4 text-muted-foreground'
                    />
                    {label}
                    <ReadyToneIcon className='size-4' tone={tone} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("streamOverlay.pills.tooltip", {
                    pill: label,
                    state: reason,
                  })}
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

import { Button } from "@deadlock-mods/ui/components/button";
import { Switch } from "@deadlock-mods/ui/components/switch";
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
  pillState,
  STREAM_PILLS,
  type StreamPill,
  toneOf,
} from "@/lib/stream-overlay/stream-steps";

const PILL_ICON = {
  overlay: BroadcastIcon,
  chat: ChatsCircleIcon,
  obs: MonitorPlayIcon,
  game: GameControllerIcon,
  safe: ShieldCheckIcon,
} satisfies Record<StreamPill, typeof BroadcastIcon>;

type StreamStatusBarProps = {
  rows: readonly StreamReadyRow[];
  onOpen: (pill: StreamPill) => void;
};

/** The overlay switch and one state pill per part of the set-up. */
export const StreamStatusBar = ({ rows, onOpen }: StreamStatusBarProps) => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const setEnabled = usePersistedStore(
    (state) => state.setStreamOverlayEnabled,
  );

  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card px-4 py-2.5'>
      <label
        className='flex items-center gap-2 font-semibold text-sm'
        htmlFor='stream-overlay-enabled'>
        <Switch
          checked={enabled}
          id='stream-overlay-enabled'
          onCheckedChange={setEnabled}
        />
        {t("streamOverlay.enable.title")}
      </label>
      <div className='h-5 w-px bg-border' />
      <ul className='flex flex-wrap items-center gap-1'>
        {STREAM_PILLS.map((pill) => {
          const state = pillState(rows, pill);
          const tone = state === null ? "info" : toneOf(state);
          const PillIcon = PILL_ICON[pill];
          const label = t(`streamOverlay.pills.${pill}`);
          return (
            <li key={pill}>
              <Button
                aria-label={t("streamOverlay.pills.aria", {
                  pill: label,
                  state: t(
                    `streamOverlay.pills.state.${state === null ? "off" : tone}`,
                  ),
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
            </li>
          );
        })}
      </ul>
    </div>
  );
};

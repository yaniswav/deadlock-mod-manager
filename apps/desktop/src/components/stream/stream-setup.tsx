import { Tabs, TabsContent, TabsList } from "@deadlock-mods/ui/components/tabs";
import {
  BroadcastIcon,
  ChatsCircleIcon,
  FilmSlateIcon,
  GameControllerIcon,
  ListChecksIcon,
  MonitorPlayIcon,
  NoteIcon,
  ShieldCheckIcon,
  TiktokLogoIcon,
  TwitchLogoIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ReadyToneIcon } from "@/components/squads/ready-tone-icon";
import {
  SettingsNavGroup,
  SettingsNavItem,
} from "@/components/shared/settings-nav";
import {
  SETUP_GROUPS,
  SETUP_STEPS,
  type SetupStep,
  stepRow,
  stepRows,
  stepState,
  toneOf,
} from "@/lib/stream-overlay/stream-steps";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamAutoVoteCard } from "./stream-auto-vote-card";
import { StreamDeckLink } from "./stream-deck-link";
import { StreamNotes } from "./stream-notes";
import { StreamObsCard } from "./stream-obs-card";
import { StreamOverlayLinks } from "./stream-overlay-links";
import { StreamReadyList } from "./stream-ready-list";
import { StreamSafeMode } from "./stream-safe-mode";
import { StreamSceneNames } from "./stream-scene-names";
import { StreamSection } from "./stream-section";
import { StreamSocialStreamCard } from "./stream-social-stream-card";
import { StreamTestEvents } from "./stream-test-events";
import { StreamTikTokChat } from "./stream-tiktok-chat";
import { StreamTwitchChannel } from "./stream-twitch-channel";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

const STEP_ICON = {
  overlay: BroadcastIcon,
  obs: MonitorPlayIcon,
  twitch: TwitchLogoIcon,
  tiktok: TiktokLogoIcon,
  socialStream: ChatsCircleIcon,
  game: GameControllerIcon,
  scenes: FilmSlateIcon,
  autoVote: ListChecksIcon,
  safe: ShieldCheckIcon,
  notes: NoteIcon,
} satisfies Record<SetupStep, typeof BroadcastIcon>;

type StreamSetupProps = {
  step: SetupStep;
  onStep: (step: SetupStep) => void;
} & ReturnType<typeof useStreamReadyRows>;

const isSetupStep = (value: string): value is SetupStep =>
  SETUP_STEPS.some((step) => step === value);

/** One step at a time, listed with its state, the way Settings lays out tabs. */
export const StreamSetup = ({
  step,
  onStep,
  rows,
  checkOf,
}: StreamSetupProps) => {
  const { t } = useTranslation();
  const running = useRunningOverlay() !== null;
  const panels = {
    overlay: (
      <div className='flex flex-col gap-4'>
        <StreamOverlayLinks />
        {running && <StreamTestEvents />}
      </div>
    ),
    obs: <StreamObsCard />,
    twitch: <StreamTwitchChannel />,
    tiktok: <StreamTikTokChat />,
    socialStream: <StreamSocialStreamCard />,
    game: (
      <StreamSection
        description={t("streamOverlay.steps.gameDescription")}
        title={t("streamOverlay.steps.game")}>
        <StreamReadyList checkOf={checkOf} rows={stepRows(rows, "game")} />
      </StreamSection>
    ),
    scenes: <StreamSceneNames />,
    autoVote: (
      <div className='flex flex-col gap-4'>
        <StreamAutoVoteCard />
        <StreamDeckLink />
      </div>
    ),
    safe: <StreamSafeMode />,
    notes: <StreamNotes />,
  } satisfies Record<SetupStep, ReactNode>;

  return (
    <Tabs
      className='flex min-h-0 flex-1 gap-6'
      onValueChange={(value) => {
        if (isSetupStep(value)) onStep(value);
      }}
      orientation='vertical'
      value={step}>
      <TabsList className='h-fit max-h-full w-56 shrink-0 flex-col [&>*]:shrink-0 items-stretch justify-start gap-0.5 overflow-y-auto bg-transparent p-0'>
        {SETUP_GROUPS.map((group) => (
          <SettingsNavGroup
            key={group.id}
            label={t(`streamOverlay.steps.groups.${group.id}`)}>
            {group.steps.map((value) => {
              const row = stepRow(rows, value);
              return (
                <SettingsNavItem
                  icon={STEP_ICON[value]}
                  key={value}
                  label={t(`streamOverlay.steps.${value}`)}
                  status={
                    <>
                      {value === "obs" && (
                        <span className='rounded border px-1.5 py-px font-normal text-[10px] text-muted-foreground'>
                          {t("streamOverlay.steps.optional")}
                        </span>
                      )}
                      {row && (
                        <ReadyToneIcon
                          className='size-4'
                          label={checkOf(row).title}
                          tone={toneOf(row.state)}
                        />
                      )}
                    </>
                  }
                  value={value}
                />
              );
            })}
          </SettingsNavGroup>
        ))}
      </TabsList>
      {SETUP_STEPS.map((value) => (
        <TabsContent
          className='mt-0 min-h-0 min-w-0 max-w-4xl flex-1 overflow-y-auto pb-2'
          key={value}
          value={value}>
          {/* The other panels show their own state. */}
          {(value === "twitch" || value === "tiktok") &&
            stepState(rows, value) !== null && (
              <div className='mb-3 rounded-lg border bg-card p-4'>
                <StreamReadyList
                  checkOf={checkOf}
                  rows={stepRows(rows, value)}
                />
              </div>
            )}
          {panels[value]}
        </TabsContent>
      ))}
    </Tabs>
  );
};

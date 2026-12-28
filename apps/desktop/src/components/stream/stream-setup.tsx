import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { CaretDownIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  isSetupOption,
  SETUP_MAIN,
  SETUP_OPTIONS,
  type SetupSection,
  setupStatus,
  stepRows,
} from "@/lib/stream-overlay/stream-steps";
import { useOverlayStartFailed } from "@/lib/stream-overlay/use-overlay-server";
import { StreamAutoVoteCard } from "./stream-auto-vote-card";
import { StreamDeckLink } from "./stream-deck-link";
import { StreamLinkSettings } from "./stream-link-settings";
import { StreamNotes } from "./stream-notes";
import { StreamObsCard } from "./stream-obs-card";
import { StreamOverlayLinks } from "./stream-overlay-links";
import { StreamReadyList } from "./stream-ready-list";
import { StreamSafeMode } from "./stream-safe-mode";
import { StreamSceneNames } from "./stream-scene-names";
import { StreamSetupAlert } from "./stream-setup-alert";
import { StreamSetupMarker } from "./stream-setup-marker";
import { StreamSetupPart } from "./stream-setup-part";
import { StreamSetupSection } from "./stream-setup-section";
import { StreamSocialStreamCard } from "./stream-social-stream-card";
import { StreamTestButtons } from "./stream-test-buttons";
import { StreamTikTokChat } from "./stream-tiktok-chat";
import { StreamTwitchChannel } from "./stream-twitch-channel";
import { useSetupSummaries } from "./use-setup-summaries";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

export type OpenedSection = { section: SetupSection | null };

type StreamSetupProps = {
  /** The one open section, a new object each time one is asked for. */
  opened: OpenedSection;
  onSection: (section: SetupSection | null) => void;
  ready: ReturnType<typeof useStreamReadyRows>;
};

/** What a first stream needs, in order; everything else waits under More options. */
export const StreamSetup = ({ opened, onSection, ready }: StreamSetupProps) => {
  const { section } = opened;
  const { t } = useTranslation();
  const { rows, checkOf } = ready;
  const summaries = useSetupSummaries(ready);
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const setEnabled = usePersistedStore(
    (state) => state.setStreamOverlayEnabled,
  );
  const startFailed = useOverlayStartFailed((state) => state.failed);
  const nsfw = stepRows(rows, "safe").find(({ state }) => state === "warn");
  const optionOpen = isSetupOption(section);
  const [moreOpen, setMoreOpen] = useState(false);

  const panels = {
    chat: (
      <div className='space-y-5 [&>*+*]:border-t [&>*+*]:pt-5'>
        <div className='space-y-4'>
          <p className='text-muted-foreground text-sm'>
            {t("streamOverlay.setup.chatDescription")}
          </p>
          <StreamTwitchChannel />
        </div>
        <StreamTikTokChat>
          <StreamReadyList checkOf={checkOf} rows={stepRows(rows, "tiktok")} />
        </StreamTikTokChat>
        <StreamSocialStreamCard />
      </div>
    ),
    obs: (
      <div className='space-y-5'>
        <StreamObsCard />
        <div className='border-t pt-5'>
          <StreamOverlayLinks />
        </div>
      </div>
    ),
    game: (
      <StreamSetupPart description={t("streamOverlay.setup.gameDescription")}>
        <StreamReadyList checkOf={checkOf} rows={stepRows(rows, "game")} />
      </StreamSetupPart>
    ),
    autoVote: <StreamAutoVoteCard />,
    streamDeck: <StreamDeckLink />,
    scenes: <StreamSceneNames />,
    safe: <StreamSafeMode />,
    links: <StreamLinkSettings />,
    samples: (
      <StreamSetupPart description={t("streamOverlay.test.details")}>
        <StreamTestButtons kinds={["skin", "kill", "assist", "death"]} />
      </StreamSetupPart>
    ),
    notes: <StreamNotes />,
  } satisfies Record<SetupSection, ReactNode>;

  const sectionProps = (id: SetupSection) => ({
    title: t(`streamOverlay.setup.titles.${id}`),
    summary: summaries[id],
    open: section === id,
    request: opened,
    onOpenChange: (open: boolean) => onSection(open ? id : null),
    children: panels[id],
  });

  return (
    <div className='flex max-w-4xl flex-col gap-3 pb-2'>
      {!enabled ? (
        <StreamSetupAlert
          action={{
            label: t("streamOverlay.setup.turnOn"),
            onClick: () => {
              setEnabled(true);
              // This button goes away, so focus moves to the switch it turned on.
              document.getElementById("stream-overlay-enabled")?.focus();
            },
          }}
          detail={t("streamOverlay.setup.overlayOffHint")}
          title={t("streamOverlay.setup.overlayOff")}
        />
      ) : (
        startFailed && (
          <StreamSetupAlert title={t("streamOverlay.startFailed")} />
        )
      )}
      {nsfw && (
        <StreamSetupAlert
          action={{
            label: t("streamOverlay.setup.reviewSkins"),
            onClick: () => onSection("safe"),
          }}
          detail={t("streamOverlay.setup.nsfwHint")}
          title={checkOf(nsfw).title}
        />
      )}
      {SETUP_MAIN.map((id, index) => (
        <StreamSetupSection
          key={id}
          marker={
            <StreamSetupMarker
              done={setupStatus(rows, id) === "done"}
              open={section === id}
              step={index + 1}
            />
          }
          {...sectionProps(id)}
        />
      ))}
      <div className='flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3'>
        <div className='min-w-0 flex-1'>
          <h2 className='font-semibold'>{t("streamOverlay.test.title")}</h2>
          <p className='text-muted-foreground text-sm'>
            {t("streamOverlay.test.description")}
          </p>
        </div>
        <StreamTestButtons kinds={["match", "vote"]} />
      </div>
      <Collapsible
        className='rounded-lg border bg-card'
        onOpenChange={(open) => {
          setMoreOpen(open);
          if (!open && optionOpen) onSection(null);
        }}
        open={moreOpen || optionOpen}>
        <h2>
          <CollapsibleTrigger className='group flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors hover:bg-muted/40'>
            <span className='shrink-0 font-semibold'>
              {t("streamOverlay.setup.more")}
            </span>
            <span className='min-w-0 flex-1 truncate text-right font-normal text-muted-foreground text-sm group-data-[state=open]:invisible'>
              {t("streamOverlay.setup.moreHint")}
            </span>
            <CaretDownIcon
              aria-hidden
              className='size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180'
            />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className='divide-y border-t'>
          {SETUP_OPTIONS.map((id) => {
            const { onOpenChange, ...props } = sectionProps(id);
            return (
              <StreamSetupSection
                key={id}
                {...props}
                onOpenChange={(open) => {
                  // Closing the option a pill opened keeps the list open.
                  setMoreOpen(true);
                  onOpenChange(open);
                }}
              />
            );
          })}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

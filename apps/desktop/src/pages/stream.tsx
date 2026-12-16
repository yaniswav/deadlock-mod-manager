import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@deadlock-mods/ui/components/tabs";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/shared/page-title";
import { StreamEditor } from "@/components/stream/editor/stream-editor";
import { StreamAutoVoteCard } from "@/components/stream/stream-auto-vote-card";
import { StreamEnableToggle } from "@/components/stream/stream-enable-toggle";
import { StreamNotes } from "@/components/stream/stream-notes";
import { StreamObsCard } from "@/components/stream/stream-obs-card";
import { StreamOverlayLinks } from "@/components/stream/stream-overlay-links";
import { StreamReadyChecklist } from "@/components/stream/stream-ready-checklist";
import { StreamSafeMode } from "@/components/stream/stream-safe-mode";
import { StreamSceneNames } from "@/components/stream/stream-scene-names";
import { StreamSocialStreamCard } from "@/components/stream/stream-social-stream-card";
import { StreamSuggestionsCard } from "@/components/stream/stream-suggestions-card";
import {
  STREAM_TABS,
  type StreamSectionTarget,
  type StreamTab,
} from "@/components/stream/stream-tabs";
import { StreamTikTokChat } from "@/components/stream/stream-tiktok-chat";
import { StreamTwitchChannel } from "@/components/stream/stream-twitch-channel";
import { StreamVotePanel } from "@/components/stream/stream-vote-panel";
import { usePersistedStore } from "@/lib/store";
import { useRememberedObsConnect } from "@/lib/stream-overlay/use-obs-connection";

const isStreamTab = (value: string): value is StreamTab =>
  STREAM_TABS.some((tab) => tab === value);

const Stream = () => {
  const { t } = useTranslation();
  useRememberedObsConnect();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  // A first visit starts where the set-up happens; later visits start live.
  const [tab, setTab] = useState<StreamTab>(enabled ? "live" : "setup");

  // Scrolls after the render that mounts the target tab's sections.
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  useEffect(() => {
    if (scrollTo === null) return;
    document
      .getElementById(scrollTo)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    setScrollTo(null);
  }, [scrollTo]);

  const goTo = ({ tab: target, section }: StreamSectionTarget) => {
    if (target) setTab(target);
    setScrollTo(section);
  };

  return (
    <div className='w-full overflow-y-auto px-5 pb-6'>
      <PageTitle
        className='mb-6'
        subtitle={t("streamOverlay.subtitle")}
        title={t("streamOverlay.title")}
      />
      <div className='flex flex-col gap-6'>
        <StreamReadyChecklist onGoTo={goTo} />
        <div id='stream-enable'>
          <StreamEnableToggle />
        </div>
        <Tabs
          onValueChange={(value) => {
            if (isStreamTab(value)) setTab(value);
          }}
          value={tab}>
          <TabsList>
            {STREAM_TABS.map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(`streamOverlay.tabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent className='mt-5 flex flex-col gap-6' value='live'>
            <StreamVotePanel />
            <StreamAutoVoteCard />
            <StreamSuggestionsCard />
            <div id='stream-safe'>
              <StreamSafeMode />
            </div>
          </TabsContent>
          <TabsContent className='mt-5 flex flex-col gap-6' value='setup'>
            <div id='stream-obs'>
              <StreamObsCard />
            </div>
            <StreamOverlayLinks />
            <div id='stream-twitch'>
              <StreamTwitchChannel />
            </div>
            <div id='stream-tiktok'>
              <StreamTikTokChat />
            </div>
            <div id='stream-social-stream'>
              <StreamSocialStreamCard />
            </div>
            <StreamSceneNames />
            <StreamNotes />
          </TabsContent>
          <TabsContent className='mt-5 flex flex-col gap-6' value='look'>
            <StreamEditor />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Stream;

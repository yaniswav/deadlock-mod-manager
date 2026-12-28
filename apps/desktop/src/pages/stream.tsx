import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@deadlock-mods/ui/components/tabs";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/shared/page-title";
import { StreamEditor } from "@/components/stream/editor/stream-editor";
import { StreamLive } from "@/components/stream/stream-live";
import {
  type OpenedSection,
  StreamSetup,
} from "@/components/stream/stream-setup";
import { StreamStatusBar } from "@/components/stream/stream-status-bar";
import { useStreamReadyRows } from "@/components/stream/use-stream-ready-rows";
import { usePersistedStore } from "@/lib/store";
import type { VoteGap } from "@/lib/stream-overlay/vote-blocker";
import {
  firstSetupSection,
  pillStep,
  sectionOf,
} from "@/lib/stream-overlay/stream-steps";

const STREAM_TABS = ["live", "setup", "look"] as const;
type StreamTab = (typeof STREAM_TABS)[number];

/** Until Setup is first entered. */
const CLOSED: OpenedSection = { section: null };

const isStreamTab = (value: string): value is StreamTab =>
  STREAM_TABS.some((tab) => tab === value);

const Stream = () => {
  const { t } = useTranslation();
  const ready = useStreamReadyRows();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  // A first visit starts where the set-up happens; later visits start live.
  const [tab, setTab] = useState<StreamTab>(enabled ? "live" : "setup");
  // Chosen on entering Setup, null before: a step that turns done must not
  // fold and take its test results or OBS buttons with it.
  const [opened, setOpened] = useState<OpenedSection | null>(() =>
    enabled ? null : { section: firstSetupSection(ready.rows) },
  );
  // Stable so the memoised Live tab does not re-render with the page.
  const openPlace = useCallback((place: VoteGap["place"]) => {
    if (place !== "look") setOpened({ section: sectionOf(place) });
    setTab(place === "look" ? "look" : "setup");
  }, []);

  return (
    <div className='flex h-full w-full min-h-0 flex-col gap-4 overflow-hidden px-5 pb-5'>
      <PageTitle
        className='shrink-0'
        subtitle={t("streamOverlay.subtitle")}
        title={t("streamOverlay.title")}
      />
      <StreamStatusBar
        checkOf={ready.checkOf}
        onOpen={(pill) => {
          setOpened({ section: sectionOf(pillStep(ready.rows, pill)) });
          setTab("setup");
        }}
        rows={ready.rows}
      />
      <Tabs
        className='flex min-h-0 flex-1 flex-col'
        onValueChange={(value) => {
          if (!isStreamTab(value)) return;
          if (value === "setup" && opened === null) {
            setOpened({ section: firstSetupSection(ready.rows) });
          }
          setTab(value);
        }}
        value={tab}>
        <TabsList className='shrink-0 self-start'>
          {STREAM_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`streamOverlay.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          className='mt-4 min-h-0 flex-1 overflow-y-auto'
          value='live'>
          <StreamLive onOpen={openPlace} />
        </TabsContent>
        <TabsContent
          className='mt-4 min-h-0 flex-1 overflow-y-auto'
          value='setup'>
          <StreamSetup
            onSection={(section) => setOpened({ section })}
            opened={opened ?? CLOSED}
            ready={ready}
          />
        </TabsContent>
        <TabsContent
          className='mt-4 min-h-0 flex-1 overflow-y-auto xl:overflow-hidden'
          value='look'>
          <StreamEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Stream;

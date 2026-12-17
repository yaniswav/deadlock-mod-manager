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
import { StreamSetup } from "@/components/stream/stream-setup";
import { StreamStatusBar } from "@/components/stream/stream-status-bar";
import { useStreamReadyRows } from "@/components/stream/use-stream-ready-rows";
import { usePersistedStore } from "@/lib/store";
import type { VoteGap } from "@/lib/stream-overlay/vote-blocker";
import {
  firstSetupStep,
  pillStep,
  type SetupStep,
} from "@/lib/stream-overlay/stream-steps";

const STREAM_TABS = ["live", "setup", "look", "background"] as const;
type StreamTab = (typeof STREAM_TABS)[number];

const isStreamTab = (value: string): value is StreamTab =>
  STREAM_TABS.some((tab) => tab === value);

const Stream = () => {
  const { t } = useTranslation();
  const ready = useStreamReadyRows();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  // A first visit starts where the set-up happens; later visits start live.
  const [tab, setTab] = useState<StreamTab>(enabled ? "live" : "setup");
  // Follows the first warning until the streamer picks a step.
  // Fixed on entering Setup so the panel never swaps while a warning is being fixed.
  const [pickedStep, setStep] = useState<SetupStep | null>(() =>
    enabled ? null : firstSetupStep(ready.rows),
  );
  const step = pickedStep ?? "obs";
  // Stable so the memoised Live tab does not re-render with the page.
  const openPlace = useCallback((place: VoteGap["place"]) => {
    if (place !== "look") setStep(place);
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
        onOpen={(pill) => {
          setStep(pillStep(ready.rows, pill));
          setTab("setup");
        }}
        rows={ready.rows}
      />
      <Tabs
        className='flex min-h-0 flex-1 flex-col'
        onValueChange={(value) => {
          if (!isStreamTab(value)) return;
          if (value === "setup" && pickedStep === null) {
            setStep(firstSetupStep(ready.rows));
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
          className='mt-4 min-h-0 flex-1 data-[state=active]:flex'
          value='setup'>
          <StreamSetup onStep={setStep} step={step} {...ready} />
        </TabsContent>
        <TabsContent
          className='mt-4 min-h-0 flex-1 overflow-y-auto xl:overflow-hidden'
          value='look'>
          <StreamEditor mode='look' />
        </TabsContent>
        <TabsContent
          className='mt-4 min-h-0 flex-1 overflow-y-auto xl:overflow-hidden'
          value='background'>
          <StreamEditor mode='background' />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Stream;

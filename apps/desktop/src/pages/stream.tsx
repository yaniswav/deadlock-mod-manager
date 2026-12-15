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
import { StreamTikTokChat } from "@/components/stream/stream-tiktok-chat";
import { StreamTwitchChannel } from "@/components/stream/stream-twitch-channel";
import { StreamVotePanel } from "@/components/stream/stream-vote-panel";
import { StreamWidgetToggles } from "@/components/stream/stream-widget-toggles";

const Stream = () => {
  const { t } = useTranslation();
  return (
    <div className='w-full overflow-y-auto px-5 pb-6'>
      <PageTitle
        className='mb-6'
        subtitle={t("streamOverlay.subtitle")}
        title={t("streamOverlay.title")}
      />
      <div className='flex flex-col gap-6'>
        <StreamReadyChecklist />
        <StreamEnableToggle />
        <StreamOverlayLinks />
        <StreamObsCard />
        <StreamTwitchChannel />
        <StreamTikTokChat />
        <StreamSocialStreamCard />
        <StreamSafeMode />
        <StreamEditor />
        <StreamWidgetToggles />
        <StreamVotePanel />
        <StreamAutoVoteCard />
        <StreamSuggestionsCard />
        <StreamSceneNames />
        <StreamNotes />
      </div>
    </div>
  );
};

export default Stream;

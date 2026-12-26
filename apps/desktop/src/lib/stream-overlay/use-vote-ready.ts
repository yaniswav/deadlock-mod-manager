import { nextMatchSkinsOn } from "@/lib/next-match-skins";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "./channel";
import { socialStreamTargetOf } from "./social-stream-settings";
import { useTikFinityLink } from "./tikfinity-link";
import { useOverlayListeners } from "./use-overlay-listeners";
import { useLiveHero } from "./use-live-hero";
import { useStreamOverlayStatus } from "./use-stream-overlay-status";

/** Whether a chat vote may open now; manual and automatic votes share it. */
export const useVoteReady = () => {
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const otherChatSet = usePersistedStore(
    (state) =>
      twitchChannelOf(state.twitchChannel) !== null ||
      socialStreamTargetOf(state.streamSocialStream) !== null,
  );
  const tikTokOn = usePersistedStore((state) => state.streamTikTok.enabled);
  const chatSet = otherChatSet || tikTokOn;
  const tikFinityLost = useTikFinityLink((state) => state.connected === false);
  const socialStreamOn = usePersistedStore(
    (state) => state.streamSocialStream.enabled,
  );
  const voteWidget = usePersistedStore(
    (state) => state.streamOverlayWidgets.vote,
  );
  const { data: status } = useStreamOverlayStatus();
  const { gameRunning } = useLiveHero();
  // The same check the result goes through, so chat never votes for nothing.
  const picksApply = usePersistedStore(
    (state) => nextMatchSkinsOn(state) && !state.isSwitching,
  );
  const overlayRunning = enabled && !!status;
  const overlayReady = overlayRunning && voteWidget && chatSet;
  const listeners = useOverlayListeners(overlayRunning && voteWidget);
  return {
    overlayRunning,
    chatSet,
    tikTokOn,
    socialStreamOn,
    tikFinityDown: tikTokOn && !otherChatSet && tikFinityLost,
    voteWidget,
    noPageOpen: overlayRunning && voteWidget && listeners === 0,
    /** The overlay runs with a chat source and the vote widget on. */
    overlayReady,
    /** And the game runs with next-match skins on, so the winner can go on. */
    ready: overlayReady && gameRunning && picksApply,
    gameRunning,
    /** Next-match skins are on and no switch is running. */
    picksApply,
  };
};

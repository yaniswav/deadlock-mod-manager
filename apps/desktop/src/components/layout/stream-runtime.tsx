import { usePersistedStore } from "@/lib/store";
import { useAutoVote } from "@/lib/stream-overlay/use-auto-vote";
import { useRememberedObsConnect } from "@/lib/stream-overlay/use-obs-connection";
import { useOverlaySnapshot } from "@/lib/stream-overlay/use-overlay-snapshot";
import { useOverlayServer } from "@/lib/stream-overlay/use-overlay-server";
import { useOverlayVotes } from "@/lib/stream-overlay/use-overlay-votes";
import { usePublishOverlay } from "@/lib/stream-overlay/use-publish-overlay";
import { useApplySuggestions } from "@/lib/stream-overlay/use-apply-suggestions";
import { useRemoteVote } from "@/lib/stream-overlay/use-remote-vote";
import { useStreamSuggestions } from "@/lib/stream-overlay/use-stream-suggestions";

/** The stream overlay's server, its snapshot feed, chat votes, suggestions and remembered OBS link, while it is on. */
export const StreamRuntime = () => {
  const token = usePersistedStore((state) => state.streamOverlayToken);
  const running = useOverlayServer(token);
  const snapshot = useOverlaySnapshot();
  usePublishOverlay(JSON.stringify(snapshot), running);
  useOverlayVotes();
  useAutoVote();
  useRemoteVote();
  useStreamSuggestions();
  useApplySuggestions();
  useRememberedObsConnect();
  return null;
};

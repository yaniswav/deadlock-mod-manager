import { usePersistedStore } from "@/lib/store";
import { useAutoVote } from "@/lib/stream-overlay/use-auto-vote";
import { useOverlaySnapshot } from "@/lib/stream-overlay/use-overlay-snapshot";
import { useOverlayServer } from "@/lib/stream-overlay/use-overlay-server";
import { useOverlayVotes } from "@/lib/stream-overlay/use-overlay-votes";
import { usePublishOverlay } from "@/lib/stream-overlay/use-publish-overlay";
import { useStreamSuggestions } from "@/lib/stream-overlay/use-stream-suggestions";

/** The stream overlay's server, its snapshot feed, chat votes and suggestions, while it is on. */
export const StreamRuntime = () => {
  const token = usePersistedStore((state) => state.streamOverlayToken);
  const running = useOverlayServer(token);
  const snapshot = useOverlaySnapshot();
  usePublishOverlay(JSON.stringify(snapshot), running);
  useOverlayVotes();
  useAutoVote();
  useStreamSuggestions();
  return null;
};

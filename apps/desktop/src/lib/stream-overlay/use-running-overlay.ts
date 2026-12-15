import { usePersistedStore } from "@/lib/store";
import type { RunningOverlay } from "./types";
import { useStreamOverlayStatus } from "./use-stream-overlay-status";

/** Null while the overlay is off or still starting. */
export const useRunningOverlay = (): RunningOverlay | null => {
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const token = usePersistedStore((state) => state.streamOverlayToken);
  const { data: status } = useStreamOverlayStatus();
  return enabled && status && token ? { status, token } : null;
};

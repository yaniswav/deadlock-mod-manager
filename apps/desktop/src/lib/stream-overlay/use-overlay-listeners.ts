import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";

const POLL_MS = 5000;

/** How many open pages count chat's votes; votes only count while one is open. */
export const useOverlayListeners = (enabled: boolean) =>
  useQuery({
    queryKey: ["stream-overlay-listeners"],
    queryFn: () => invoke<number>("get_stream_overlay_listeners"),
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
    meta: { skipGlobalErrorHandler: true },
  }).data;

/** Open overlay feeds, with votes or not; pages can share one, so only 0 is exact. */
export const useOverlayPages = (enabled: boolean) =>
  useQuery({
    queryKey: ["stream-overlay-pages"],
    queryFn: () => invoke<number>("get_stream_overlay_pages"),
    enabled,
    refetchInterval: POLL_MS,
    meta: { skipGlobalErrorHandler: true },
  }).data;

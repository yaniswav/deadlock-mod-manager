import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";

const POLL_MS = 5000;

/** How many overlay pages are open; chat's votes only count while one is. */
export const useOverlayListeners = (enabled: boolean) =>
  useQuery({
    queryKey: ["stream-overlay-listeners"],
    queryFn: () => invoke<number>("get_stream_overlay_listeners"),
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
    meta: { skipGlobalErrorHandler: true },
  }).data;

/** How many overlay pages are open, the ones without votes included. */
export const useOverlayPages = (enabled: boolean) =>
  useQuery({
    queryKey: ["stream-overlay-pages"],
    queryFn: () => invoke<number>("get_stream_overlay_pages"),
    enabled,
    refetchInterval: POLL_MS,
    meta: { skipGlobalErrorHandler: true },
  }).data;

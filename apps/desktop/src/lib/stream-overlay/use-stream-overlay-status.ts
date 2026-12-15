import { useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import type { StreamOverlayStatus } from "@/types/generated/StreamOverlayStatus";
import { STREAM_OVERLAY_STATUS_KEY } from "./constants";

/** Null while the server is off. The runtime writes it after each start and stop. */
export const useStreamOverlayStatus = () =>
  useQuery({
    queryKey: STREAM_OVERLAY_STATUS_KEY,
    queryFn: () =>
      invoke<StreamOverlayStatus | null>("get_stream_overlay_status"),
    meta: { skipGlobalErrorHandler: true },
  });

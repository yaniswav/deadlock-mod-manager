import type { StreamReadyRow } from "@/lib/stream-overlay/readiness";

export type StreamTab = "live" | "setup" | "look";

export const STREAM_TABS: readonly StreamTab[] = ["live", "setup", "look"];

export type StreamSectionTarget = { tab: StreamTab | null; section: string };

/** Where each checklist warning is fixed; null where it is fixed outside DMM. */
export const READY_ROW_TARGETS = {
  overlay: { tab: null, section: "stream-enable" },
  twitch: { tab: "setup", section: "stream-twitch" },
  tiktok: { tab: "setup", section: "stream-tiktok" },
  socialStream: { tab: "setup", section: "stream-social-stream" },
  obs: { tab: "setup", section: "stream-obs" },
  bridge: null,
  nextMatchSkins: null,
  nsfw: { tab: "live", section: "stream-safe" },
} satisfies Record<StreamReadyRow["id"], StreamSectionTarget | null>;

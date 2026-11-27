export const ONLINE_WINDOW_MS = 3 * 60_000;

export type Presence = "online" | "offline" | "unknown";

/** `undefined` comes from servers that do not report presence; `null` means never seen. */
export const memberPresence = (
  lastSeenAt: string | null | undefined,
  now: number,
): Presence => {
  if (lastSeenAt === undefined) return "unknown";
  if (lastSeenAt === null) return "offline";
  return now - Date.parse(lastSeenAt) <= ONLINE_WINDOW_MS
    ? "online"
    : "offline";
};

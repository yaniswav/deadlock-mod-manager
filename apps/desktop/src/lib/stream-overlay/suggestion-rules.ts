import type { ModDto } from "@deadlock-mods/shared";
import { ModCategory } from "@/lib/constants";
import { isDownloadFailed, isDownloadInProgress } from "@/lib/download/status";
import { resolveModHero } from "@/lib/mods/hero-resolution";
import { wardrobeMode } from "@/lib/squads/wardrobe";
import type { WithholdNoticeDto } from "@/types/generated/WithholdNoticeDto";
import type { LocalMod, ModDownloadItem, ModStatus } from "@/types/mods";

export const SUGGESTION_COOLDOWN_MS = 10 * 60_000;
/** Between two lookups from any viewers, so a raid can't get GameBanana to rate-limit the streamer. */
export const SUGGESTION_LOOKUP_SPACING_MS = 3_000;
export const MAX_OPEN_SUGGESTIONS = 10;
const MAX_SUGGESTION_BYTES = 400 * 1024 * 1024;
const MAX_NAME_LENGTH = 200;
const MAX_IMAGE_URL_LENGTH = 2048;
const SKIN_CATEGORIES: ReadonlySet<string> = new Set([
  ModCategory.SKINS,
  ModCategory.MODEL_REPLACEMENT,
]);

export type ChatPlatform = "twitch" | "tiktok" | "socialStream";

/**
 * What the streamer decided; how the download goes is read from the library.
 * "autoApproved" was downloaded without the streamer looking: votes leave it
 * out until they approve it. "toApply" is approved and goes on the hero once
 * downloaded.
 */
type SuggestionDecision =
  | "pending"
  | "approved"
  | "toApply"
  | "autoApproved"
  | "rejected";

export type StreamSuggestion = {
  remoteId: string;
  hero: string;
  name: string;
  image: string | null;
  /** The viewer's display name; it never leaves the Stream page. */
  by: string;
  platform: ChatPlatform;
  /** Unix ms. */
  at: number;
  status: SuggestionDecision;
};

/**
 * "rejected" is the streamer's Dismiss: the mod is not suggested again until
 * Clear. "unreviewed" is an automatic download the streamer has not approved.
 * "waitingToApply" is downloaded and waits to go on; votes still offer it.
 */
export type SuggestionStatus =
  | "pending"
  | "downloading"
  | "ready"
  | "waitingToApply"
  | "unreviewed"
  | "rejected"
  | "failed";

export type SuggestionRejection =
  | "unavailable"
  | "notASkin"
  | "noHero"
  | "nsfw"
  | "tooBig";

export type SuggestedMod = Pick<
  ModDto,
  | "remoteId"
  | "name"
  | "category"
  | "hero"
  | "isNSFW"
  | "isAudio"
  | "isMap"
  | "downloadable"
  | "thumbnailUrl"
  | "images"
> & { withheld?: WithholdNoticeDto | null };

type SuggestedFile = Pick<ModDownloadItem, "size" | "isArchived">;

export type LibraryStatuses = ReadonlyMap<string, ModStatus>;

export const libraryStatuses = (
  mods: readonly Pick<LocalMod, "remoteId" | "status">[],
): LibraryStatuses => new Map(mods.map((mod) => [mod.remoteId, mod.status]));

export const suggestionStatus = (
  suggestion: Pick<StreamSuggestion, "status">,
  modStatus: ModStatus | undefined,
): SuggestionStatus => {
  if (suggestion.status === "rejected") return "rejected";
  // Approved but gone: the download never started, or the mod was deleted since.
  if (modStatus === undefined)
    return suggestion.status === "pending" ? "pending" : "failed";
  if (isDownloadInProgress(modStatus)) return "downloading";
  if (isDownloadFailed(modStatus)) return "failed";
  if (suggestion.status === "autoApproved") return "unreviewed";
  return suggestion.status === "toApply" ? "waitingToApply" : "ready";
};

const isOpen = (status: SuggestionStatus) =>
  status === "pending" || status === "downloading";

/** Waiting for the streamer or still downloading; the queue holds at most 10. */
export const openSuggestionCount = (
  queue: readonly StreamSuggestion[],
  library: LibraryStatuses,
) =>
  queue.filter((item) =>
    isOpen(suggestionStatus(item, library.get(item.remoteId))),
  ).length;

/**
 * Entries Clear removes: what the streamer dismissed and downloads that ended.
 * An unreviewed download stays, even a failed one that can be retried, since
 * its entry is what keeps it out of votes,
 * and so does one still waiting to go on.
 */
export const finishedSuggestionIds = (
  queue: readonly StreamSuggestion[],
  library: LibraryStatuses,
) =>
  queue
    .filter((item) => {
      const status = suggestionStatus(item, library.get(item.remoteId));
      return (
        !isOpen(status) &&
        !(item.status === "autoApproved" && library.has(item.remoteId)) &&
        item.status !== "toApply"
      );
    })
    .map((item) => item.remoteId);

/**
 * An entry's decision once its approval looked the mod up. An unreviewed
 * download the catalog now refuses stays unreviewed: it is in the library
 * already, and that entry is what keeps it out of votes.
 */
export const approvalDecision = (
  current: StreamSuggestion["status"],
  passed: boolean,
  auto: boolean,
  apply = false,
): StreamSuggestion["status"] => {
  if (passed) return apply ? "toApply" : auto ? "autoApproved" : "approved";
  return current === "autoApproved" ? current : "rejected";
};

/** Mods downloaded on their own that the streamer has not approved; votes leave them out. */
export const unreviewedSuggestionIds = (
  queue: readonly StreamSuggestion[],
): ReadonlySet<string> =>
  new Set(
    queue
      .filter((item) => item.status === "autoApproved")
      .map((item) => item.remoteId),
  );

/**
 * Whether "Approve automatically" may download a suggestion just queued: one
 * file of known size, and a queue within the open limit, counting every entry
 * Clear has not removed, so downloads stay bounded. Anything else waits for
 * the streamer.
 */
export const mayAutoApprove = (
  queue: readonly StreamSuggestion[],
  files: readonly SuggestedFile[],
) => {
  const [file, ...others] = currentFiles(files);
  return (
    queue.length <= MAX_OPEN_SUGGESTIONS &&
    file !== undefined &&
    others.length === 0 &&
    file.size > 0
  );
};

export type SuggestionIntake = {
  queue: readonly StreamSuggestion[];
  library: LibraryStatuses;
  /** Mods being looked up right now. */
  inFlight: ReadonlySet<string>;
  /** When each viewer last got a suggestion looked up; in memory only. */
  lastByViewer: ReadonlyMap<string, number>;
  /** When any viewer last got one looked up. */
  lastLookupAt: number | null;
};

/**
 * Why chat's `!suggest` is turned away before any lookup, or null to look it
 * up. A mod already known costs the viewer nothing; only a lookup starts the
 * 10 minutes.
 */
/** Whether the queue can take this mod: not already known, and not full. */
export const queueDenial = (
  {
    queue,
    library,
    inFlight,
  }: Pick<SuggestionIntake, "queue" | "library" | "inFlight">,
  remoteId: string,
): "known" | "full" | null => {
  if (
    inFlight.has(remoteId) ||
    library.has(remoteId) ||
    queue.some((item) => item.remoteId === remoteId)
  )
    return "known";
  return openSuggestionCount(queue, library) + inFlight.size >=
    MAX_OPEN_SUGGESTIONS
    ? "full"
    : null;
};

export const suggestionDenial = (
  intake: SuggestionIntake,
  {
    viewerKey,
    remoteId,
    now,
  }: { viewerKey: string; remoteId: string; now: number },
): "known" | "full" | "cooldown" | "busy" | null => {
  const { lastByViewer, lastLookupAt } = intake;
  const queued = queueDenial(intake, remoteId);
  if (queued !== null) return queued;
  const last = lastByViewer.get(viewerKey);
  if (last !== undefined && now - last < SUGGESTION_COOLDOWN_MS)
    return "cooldown";
  return lastLookupAt !== null &&
    now - lastLookupAt < SUGGESTION_LOOKUP_SPACING_MS
    ? "busy"
    : null;
};

/** The files a download can pick from; older versions are left out. */
export const currentFiles = <T extends SuggestedFile>(files: readonly T[]) =>
  files.filter((file) => !file.isArchived);

/** The hero a catalog mod skins, or why chat may not suggest it. */
export const judgeSuggestedMod = (
  mod: SuggestedMod,
):
  | { kind: "ok"; hero: string }
  | { kind: "rejected"; reason: SuggestionRejection } => {
  if (!mod.downloadable || mod.withheld) {
    return { kind: "rejected", reason: "unavailable" };
  }
  if (mod.isNSFW) return { kind: "rejected", reason: "nsfw" };
  if (mod.isAudio || mod.isMap || !SKIN_CATEGORIES.has(mod.category)) {
    return { kind: "rejected", reason: "notASkin" };
  }
  const { hero } = resolveModHero(mod);
  return hero ? { kind: "ok", hero } : { kind: "rejected", reason: "noHero" };
};

/** A size of 0 is unknown and passes; a mod with several files passes when one fits. */
export const judgeSuggestedFiles = (
  files: readonly SuggestedFile[],
): SuggestionRejection | null => {
  const current = currentFiles(files);
  if (current.length === 0) return "unavailable";
  return current.every((file) => file.size > MAX_SUGGESTION_BYTES)
    ? "tooBig"
    : null;
};

const imageUrl = (url: string | null | undefined) =>
  url && /^https:\/\//i.test(url) && url.length <= MAX_IMAGE_URL_LENGTH
    ? url
    : null;

export const newSuggestion = (
  mod: SuggestedMod,
  hero: string,
  viewer: { by: string; platform: ChatPlatform },
  at: number,
): StreamSuggestion => ({
  remoteId: mod.remoteId,
  hero,
  name: mod.name.slice(0, MAX_NAME_LENGTH),
  image: imageUrl(mod.thumbnailUrl) ?? imageUrl(mod.images[0]),
  // Twitch and TikFinity cap names well below this already.
  by: viewer.by.slice(0, 100),
  platform: viewer.platform,
  at,
  status: "pending",
});

/**
 * Downloaded chat suggestions the streamer approved, oldest first: the ones
 * votes put forward. The vote's own candidates decide the hero, since the
 * library may place a mod on another hero than the catalog did.
 */
export const readySuggestionIds = (
  queue: readonly StreamSuggestion[],
  library: LibraryStatuses,
) =>
  queue
    .filter((item) => {
      const status = suggestionStatus(item, library.get(item.remoteId));
      return status === "ready" || status === "waitingToApply";
    })
    .sort((a, b) => a.at - b.at)
    .map((item) => item.remoteId);

/**
 * Wraps a vote's random `pick` so option 1 is one of the ready suggestions
 * among the candidates, picked the same way, when there is one.
 */
export const preferSuggestion =
  (
    suggested: readonly string[],
    pick: (count: number, remoteIds: readonly string[]) => string[],
  ) =>
  (count: number, remoteIds: readonly string[]): string[] => {
    const [chosen] = pick(
      1,
      suggested.filter((id) => remoteIds.includes(id)),
    );
    if (chosen === undefined || count < 1) return pick(count, remoteIds);
    return [
      chosen,
      ...pick(
        count - 1,
        remoteIds.filter((id) => id !== chosen),
      ),
    ];
  };

export type SuggestionApplyStep =
  | { kind: "pick"; mode: "now" | "nextMatch" }
  | { kind: "wait"; reason: "gameRunning" | "unknown" }
  | { kind: "unavailable" };

type SuggestionApplyChecks = {
  /** Null when the game state could not be read. */
  gameRunning: () => Promise<boolean | null>;
  nextMatchOn: () => boolean;
  /** Null when the files could not be checked. */
  swappable: (
    remoteIds: readonly string[],
  ) => Promise<ReadonlyMap<string, { source: string }> | null>;
};

/**
 * How a downloaded "toApply" suggestion goes on. A wait keeps it queued to
 * retry; an unknown game state waits too, since putting it on now would
 * rewrite files under a game that may be running.
 */
export const suggestionApplyStep = async (
  remoteId: string,
  checks: SuggestionApplyChecks,
): Promise<SuggestionApplyStep> => {
  const running = await checks.gameRunning();
  if (running === null) return { kind: "wait", reason: "unknown" };
  const mode = wardrobeMode(running, checks.nextMatchOn());
  if (mode === "view") return { kind: "wait", reason: "gameRunning" };
  if (mode === "now") return { kind: "pick", mode };
  // The wardrobe only offers skins a next-match apply can read.
  const sources = await checks.swappable([remoteId]);
  if (sources === null) return { kind: "wait", reason: "unknown" };
  const source = sources.get(remoteId);
  return !source || source.source === "unavailable"
    ? { kind: "unavailable" }
    : { kind: "pick", mode };
};

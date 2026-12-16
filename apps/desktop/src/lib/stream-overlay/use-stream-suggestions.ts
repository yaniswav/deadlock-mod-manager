import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { suggestedRemoteId } from "./suggest-command";
import { isNewAsk } from "./suggestion-asks";
import { lookUpSuggestion } from "./suggestion-download";
import {
  type ChatPlatform,
  libraryStatuses,
  mayAutoApprove,
  newSuggestion,
  SUGGESTION_COOLDOWN_MS,
  suggestionDenial,
} from "./suggestion-rules";
import { useApproveSuggestion } from "./use-approve-suggestion";
import { type ChatLine, useChatListener } from "./use-chat-listener";
import { logStreamActivity } from "./stream-activity";

const logger = createLogger("stream-overlay");

// Module state outlives a reconnect; a restart of DMM forgets the cooldowns.
const lastByViewer = new Map<string, number>();
const inFlight = new Set<string>();
let lastLookupAt: number | null = null;
/** Per viewer and mod, so a viewer repeating `!suggest` counts once per stream. */
const lastAskByViewer = new Map<string, number>();

type SuggestionRequest = {
  remoteId: string;
  by: string;
  platform: ChatPlatform;
  at: number;
};

const claimAsk = (viewerKey: string, remoteId: string, now: number) => {
  for (const [key, at] of lastAskByViewer) {
    if (isNewAsk(at, now)) lastAskByViewer.delete(key);
  }
  const key = `${viewerKey}|${remoteId}`;
  if (lastAskByViewer.has(key)) return false;
  lastAskByViewer.set(key, now);
  return true;
};

const stampViewer = (viewerKey: string, now: number) => {
  for (const [key, at] of lastByViewer) {
    if (now - at >= SUGGESTION_COOLDOWN_MS) lastByViewer.delete(key);
  }
  lastByViewer.set(viewerKey, now);
};

/** Queues the skins chat suggests with `!suggest` while the overlay runs. */
export const useStreamSuggestions = () => {
  const queryClient = useQueryClient();
  const { mutate: approveSuggestion } = useApproveSuggestion();

  const { mutate: lookUp } = useMutation({
    mutationFn: ({ remoteId }: SuggestionRequest) =>
      lookUpSuggestion(queryClient, remoteId),
    meta: { skipGlobalErrorHandler: true },
    onSuccess: (found, request) => {
      if (found.kind === "rejected") {
        logger
          .withMetadata({ remoteId: request.remoteId, reason: found.reason })
          .debug("Chat suggestion turned away");
        return;
      }
      const {
        addStreamSuggestion,
        recordStreamSuggestionAsk,
        streamSuggestionsAutoApprove,
      } = usePersistedStore.getState();
      addStreamSuggestion(
        newSuggestion(found.mod, found.hero, request, request.at),
      );
      const queue = usePersistedStore.getState().streamSuggestions;
      const added = queue.some(
        (item) =>
          item.remoteId === request.remoteId && item.status === "pending",
      );
      if (added) {
        recordStreamSuggestionAsk(request.remoteId, request.at);
        logStreamActivity({
          at: Date.now(),
          kind: "suggestion",
          hero: found.hero,
        });
      }
      if (!added || !streamSuggestionsAutoApprove) return;
      if (mayAutoApprove(queue, found.files)) {
        approveSuggestion({ remoteId: request.remoteId, auto: true });
      } else {
        logger
          .withMetadata({ remoteId: request.remoteId })
          .debug("Chat suggestion left for the streamer to approve");
      }
    },
    onError: (error, request) => {
      logger
        .withMetadata({ remoteId: request.remoteId })
        .withError(error)
        .debug("Chat suggestion lookup failed");
    },
    onSettled: (_found, _error, request) => {
      inFlight.delete(request.remoteId);
    },
  });

  const onChat = useCallback(
    ({ text, user, viewerId, platform }: ChatLine) => {
      const remoteId = suggestedRemoteId(text);
      if (remoteId === null) return;
      const viewerKey = `${platform}:${viewerId.toLowerCase()}`;
      const now = Date.now();
      const { streamSuggestions, localMods, recordStreamSuggestionAsk } =
        usePersistedStore.getState();
      const denial = suggestionDenial(
        {
          queue: streamSuggestions,
          library: libraryStatuses(localMods),
          inFlight,
          lastByViewer,
          lastLookupAt,
        },
        { viewerKey, remoteId, now },
      );
      const queued = streamSuggestions.some(
        (item) => item.remoteId === remoteId,
      );
      if (queued && claimAsk(viewerKey, remoteId, now)) {
        recordStreamSuggestionAsk(remoteId, now);
      }
      if (denial !== null) {
        logger
          .withMetadata({ remoteId, denial })
          .debug("Chat suggestion ignored");
        return;
      }
      stampViewer(viewerKey, now);
      claimAsk(viewerKey, remoteId, now);
      lastLookupAt = now;
      inFlight.add(remoteId);
      lookUp({ remoteId, by: user, platform, at: now });
    },
    [lookUp],
  );

  useChatListener(onChat);
};

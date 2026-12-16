import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createLogger } from "@/lib/logger";
import { STALE_TIME_API } from "@/lib/query-constants";
import { usePersistedStore } from "@/lib/store";
import { downloadSuggestion } from "./suggestion-download";
import { approvalDecision } from "./suggestion-rules";

const logger = createLogger("stream-overlay");

type SuggestionApproval = {
  remoteId: string;
  /** "Approve automatically", right after the lookup that queued it. */
  auto: boolean;
  /** Put it on the hero once downloaded. */
  apply?: boolean;
};

/**
 * Approves a chat suggestion: its download starts, or it waits for a file
 * choice on the mod's page. A mod that no longer passes the rules is dismissed,
 * unless it was downloaded already.
 */
export const useApproveSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ remoteId, auto, apply }: SuggestionApproval) => {
      // The automatic path looked the mod up a moment ago.
      const result = await downloadSuggestion(
        queryClient,
        remoteId,
        auto ? STALE_TIME_API : 0,
      );
      if (result === "chooseFile") {
        logger
          .withMetadata({ remoteId })
          .debug("Chat suggestion waits for a file choice");
        return result;
      }
      const { streamSuggestions, setStreamSuggestionStatus } =
        usePersistedStore.getState();
      const entry = streamSuggestions.find(
        (item) => item.remoteId === remoteId,
      );
      if (entry)
        setStreamSuggestionStatus(
          remoteId,
          approvalDecision(
            entry.status,
            result === "queued" || result === "inLibrary",
            auto,
            apply,
          ),
        );
      return result;
    },
    onError: (error, { remoteId }) =>
      logger
        .withMetadata({ remoteId })
        .withError(error)
        .warn("Could not approve a chat suggestion"),
    meta: { skipGlobalErrorHandler: true },
  });
};

import { Button } from "@deadlock-mods/ui/components/button";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import {
  finishedSuggestionIds,
  libraryStatuses,
  suggestionStatus,
} from "@/lib/stream-overlay/suggestion-rules";
import { StreamSection } from "./stream-section";
import { StreamSuggestionRow } from "./stream-suggestion-row";

/** Clearing an entry keeps its download: the mod leaves the library only from My Mods. */
export const StreamSuggestionsCard = () => {
  const { t } = useTranslation();
  const queue = usePersistedStore((state) => state.streamSuggestions);
  const localMods = usePersistedStore((state) => state.localMods);
  const autoApprove = usePersistedStore(
    (state) => state.streamSuggestionsAutoApprove,
  );
  const setAutoApprove = usePersistedStore(
    (state) => state.setStreamSuggestionsAutoApprove,
  );
  const dropSuggestions = usePersistedStore(
    (state) => state.dropStreamSuggestions,
  );
  const asks = usePersistedStore((state) => state.streamSuggestionAsks);
  const fileChoices = usePersistedStore((state) => state.streamSkinFileChoices);
  const library = useMemo(() => libraryStatuses(localMods), [localMods]);
  const mostAsked = useMemo(
    () =>
      [...queue].sort(
        (a, b) =>
          (asks[b.remoteId]?.count ?? 0) - (asks[a.remoteId]?.count ?? 0),
      ),
    [queue, asks],
  );
  const finished = finishedSuggestionIds(queue, library);

  return (
    <StreamSection
      description={t("streamOverlay.suggestions.description")}
      details={[
        t("streamOverlay.suggestions.details"),
        t("streamOverlay.suggestions.autoApproveWaits"),
      ]}
      title={t("streamOverlay.suggestions.title")}>
      <SettingToggleRow
        checked={autoApprove}
        compact
        description={t("streamOverlay.suggestions.autoApproveDescription")}
        id='stream-suggestions-auto-approve'
        onCheckedChange={setAutoApprove}
        title={t("streamOverlay.suggestions.autoApprove")}
      />
      {queue.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.suggestions.empty")}
        </p>
      ) : (
        <ul className='divide-y rounded-md border'>
          {mostAsked.map((suggestion) => (
            <StreamSuggestionRow
              asks={asks[suggestion.remoteId]}
              chosen={fileChoices}
              mod={findLocalMod(localMods, suggestion.remoteId)}
              key={suggestion.remoteId}
              status={suggestionStatus(
                suggestion,
                library.get(suggestion.remoteId),
              )}
              suggestion={suggestion}
            />
          ))}
        </ul>
      )}
      {finished.length > 0 && (
        <Button
          onClick={() => dropSuggestions(finished)}
          size='sm'
          variant='outline'>
          {t("streamOverlay.suggestions.clear")}
        </Button>
      )}
    </StreamSection>
  );
};

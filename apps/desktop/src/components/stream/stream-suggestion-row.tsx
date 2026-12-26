import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { usePersistedStore } from "@/lib/store";
import type { SuggestionAsk } from "@/lib/stream-overlay/suggestion-asks";
import { needsFileChoice } from "@/lib/stream-overlay/vote-candidates";
import { ChooseSharedVariantButton } from "@/components/squads/choose-shared-variant-button";
import type { LocalMod, ModFileTree } from "@/types/mods";
import type {
  StreamSuggestion,
  SuggestionStatus,
} from "@/lib/stream-overlay/suggestion-rules";
import { useApproveSuggestion } from "@/lib/stream-overlay/use-approve-suggestion";

type StreamSuggestionRowProps = {
  suggestion: StreamSuggestion;
  status: SuggestionStatus;
  asks: SuggestionAsk | undefined;
  mod: LocalMod | undefined;
  /** Mods the streamer picked files for. */
  chosen: Readonly<Record<string, ModFileTree>>;
};

export const StreamSuggestionRow = ({
  suggestion,
  status,
  asks,
  mod,
  chosen,
}: StreamSuggestionRowProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const approve = useApproveSuggestion();
  const setStatus = usePersistedStore(
    (state) => state.setStreamSuggestionStatus,
  );
  const setFileChoice = usePersistedStore(
    (state) => state.setStreamSkinFileChoice,
  );
  const { remoteId } = suggestion;

  const onApprove = (apply: boolean) =>
    approve.mutate(
      { remoteId, auto: false, apply },
      {
        onSuccess: (result) => {
          if (result === "chooseFile") {
            toast.info(t("streamOverlay.suggestions.chooseFile"));
            navigate(`/mods/${remoteId}`);
          } else if (result !== "queued" && result !== "inLibrary") {
            toast.warning(
              status === "unreviewed"
                ? t("streamOverlay.suggestions.noLongerAllowedDownloaded")
                : t("streamOverlay.suggestions.noLongerAllowed"),
            );
          }
        },
        onError: () =>
          toast.error(t("streamOverlay.suggestions.approveFailed")),
      },
    );

  const approveButton = (
    <Button
      isLoading={approve.isPending}
      onClick={() => onApprove(false)}
      size='sm'
      variant='outline'>
      {t("streamOverlay.suggestions.approve")}
    </Button>
  );
  const applyButton = (
    <Button
      disabled={approve.isPending || status === "waitingToApply"}
      onClick={() =>
        status === "ready" ? setStatus(remoteId, "toApply") : onApprove(true)
      }
      size='sm'>
      {t(
        status === "pending"
          ? "streamOverlay.suggestions.downloadAndApply"
          : "streamOverlay.suggestions.apply",
      )}
    </Button>
  );

  return (
    <li className='flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-sm'>
      {/* Only while pending: the catalog may flag the mod after its lookup. */}
      {status === "pending" && suggestion.image ? (
        <img
          alt=''
          className='size-12 shrink-0 rounded object-cover'
          src={suggestion.image}
        />
      ) : (
        <div className='size-12 shrink-0 rounded bg-muted' />
      )}
      <div className='min-w-0 flex-1'>
        <p className='truncate font-medium' title={suggestion.name}>
          {suggestion.name}
        </p>
        <p className='truncate text-muted-foreground text-xs'>
          {t("streamOverlay.suggestions.by", {
            hero: suggestion.hero,
            name: suggestion.by,
            platform: t(
              `streamOverlay.suggestions.platform.${suggestion.platform}`,
            ),
          })}
        </p>
        {asks && asks.count > 1 && (
          <p className='truncate font-medium text-primary text-xs'>
            {asks.streams > 1
              ? t("streamOverlay.suggestions.askedOver", {
                  count: asks.count,
                  streams: asks.streams,
                })
              : t("streamOverlay.suggestions.asked", { count: asks.count })}
          </p>
        )}
      </div>
      {status === "pending" ? (
        <div className='flex w-full flex-wrap justify-end gap-2'>
          {applyButton}
          {approveButton}
          <Button
            disabled={approve.isPending}
            onClick={() => setStatus(remoteId, "rejected")}
            size='sm'
            variant='outline'>
            {t("streamOverlay.suggestions.dismiss")}
          </Button>
        </div>
      ) : (
        <div className='flex w-full flex-wrap items-center justify-end gap-2'>
          <span className='text-muted-foreground text-xs'>
            {t(`streamOverlay.suggestions.status.${status}`)}
          </span>
          {/* No Dismiss: Clear would drop the entry that keeps this download out of votes. */}
          {(status === "unreviewed" ||
            (status === "failed" && suggestion.status === "autoApproved")) &&
            approveButton}
          {(status === "ready" ||
            status === "unreviewed" ||
            status === "waitingToApply") &&
            (mod?.installedFileTree && needsFileChoice(mod, chosen) ? (
              <ChooseSharedVariantButton
                label={t("streamOverlay.suggestions.chooseFiles")}
                modName={mod.name}
                onChosen={(tree) => setFileChoice(remoteId, tree)}
                remoteId={remoteId}
                tree={mod.installedFileTree}
                variant='outline'
              />
            ) : (
              applyButton
            ))}
        </div>
      )}
    </li>
  );
};

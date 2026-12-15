import type { QueryClient } from "@tanstack/react-query";
import { queueModDownload } from "@/hooks/use-download";
import { modDownloadsQueryOptions } from "@/hooks/use-mod-downloads";
import { getMod } from "@/lib/api-client";
import { modDetailQueryKey } from "@/lib/mods/mod-query-cache";
import { STALE_TIME_API } from "@/lib/query-constants";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import type { ModDownloadItem } from "@/types/mods";
import {
  currentFiles,
  judgeSuggestedFiles,
  judgeSuggestedMod,
  type SuggestionRejection,
} from "./suggestion-rules";

type SuggestionLookup =
  | { kind: "rejected"; reason: SuggestionRejection }
  | {
      kind: "ok";
      hero: string;
      mod: Awaited<ReturnType<typeof getMod>>;
      files: ModDownloadItem[];
    };

/**
 * Looks a suggested mod up the way the Mods Store does and checks it, files
 * included. The catalog turns away a submission GameBanana files under
 * another game; one with no game listed has to pass the skin and hero rules.
 */
export const lookUpSuggestion = async (
  queryClient: QueryClient,
  remoteId: string,
  staleTime = STALE_TIME_API,
): Promise<SuggestionLookup> => {
  const mod = await queryClient.fetchQuery({
    queryKey: modDetailQueryKey(remoteId),
    queryFn: () => getMod(remoteId),
    staleTime,
  });
  const verdict = judgeSuggestedMod(mod);
  if (verdict.kind === "rejected") return verdict;
  const { downloads } = await queryClient.fetchQuery(
    modDownloadsQueryOptions(remoteId),
  );
  const reason = judgeSuggestedFiles(downloads);
  return reason
    ? { kind: "rejected", reason }
    : { kind: "ok", hero: verdict.hero, mod, files: downloads };
};

export type SuggestionDownload =
  | "queued"
  | "inLibrary"
  | "chooseFile"
  | SuggestionRejection;

/**
 * Downloads an approved suggestion into the library without installing it.
 * Like a collection download, it never picks among several files: those wait
 * for the streamer on the mod's page. `staleTime` 0 checks the catalog again,
 * for a mod flagged since it was suggested.
 */
export const downloadSuggestion = async (
  queryClient: QueryClient,
  remoteId: string,
  staleTime: number,
): Promise<SuggestionDownload> => {
  const found = await lookUpSuggestion(queryClient, remoteId, staleTime);
  if (found.kind === "rejected") return found.reason;
  const { localMods, getActiveProfile } = usePersistedStore.getState();
  if (findLocalMod(localMods, remoteId)) return "inLibrary";
  const files = currentFiles(found.files);
  if (files.length !== 1) return "chooseFile";
  queueModDownload(found.mod, files, {
    allFiles: found.files,
    profileFolder: getActiveProfile()?.folderName ?? null,
  });
  return "queued";
};

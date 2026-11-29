import { skipToken, useQuery } from "@tanstack/react-query";
import { usePersistedStore } from "@/lib/store";
import { getSyncLoginStatus, syncLoginStatusKey } from "@/lib/sync/sync-client";
import { listSquads } from "./squads-api";
import {
  type SuggestableMod,
  type SuggestTarget,
  suggestTargets,
} from "./suggest-targets";
import { SQUADS_POLL_INTERVAL_MS, squadsKey } from "./use-squads";

type SuggestContext = {
  serverOrigin: string;
  targets: SuggestTarget[];
};

/** Reads the squads the bottom bar already polls; null hides the suggest action. */
export const useSuggestTargets = (
  mod: SuggestableMod,
): SuggestContext | null => {
  const serverOrigin = usePersistedStore((state) => state.syncServerUrl);
  const login = useQuery({
    queryKey: syncLoginStatusKey(serverOrigin ?? ""),
    queryFn: serverOrigin ? () => getSyncLoginStatus(serverOrigin) : skipToken,
  });
  const signedIn = login.data?.signedIn === true;
  const squads = useQuery({
    queryKey: squadsKey(serverOrigin ?? ""),
    queryFn:
      serverOrigin && signedIn ? () => listSquads(serverOrigin) : skipToken,
    staleTime: SQUADS_POLL_INTERVAL_MS,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  });
  const targets = suggestTargets({ signedIn, squads: squads.data, mod });
  return serverOrigin && targets ? { serverOrigin, targets } : null;
};

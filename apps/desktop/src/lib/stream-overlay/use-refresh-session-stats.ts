import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { SESSION_REFRESH_MS } from "./constants";

/**
 * Stats queries never refetch on their own once fetched, and the overlay runs
 * for a whole stream. Asks again on a timer; the stats cache's TTL and
 * deadlock-api's ingestion still decide when a match shows up.
 */
export const useRefreshSessionStats = (accountId: number | null) => {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (accountId === null) return;
    const accountKey = `:${accountId}`;
    const timer = setInterval(() => {
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [scope, key] }) =>
          scope === "stats" && String(key).endsWith(accountKey),
      });
      void queryClient.invalidateQueries({
        queryKey: ["local-match-history", accountId],
      });
    }, SESSION_REFRESH_MS);
    return () => clearInterval(timer);
  }, [accountId, queryClient]);
};

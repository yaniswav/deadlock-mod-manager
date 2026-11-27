import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  checkSyncServer,
  getSyncLoginStatus,
  startSyncLogin,
  syncLoginStatusKey,
  syncLogout,
} from "./sync-client";

export {
  type SyncLoginResult,
  subscribeSyncLoginResults,
} from "./sync-login-listener";

export const useSyncLoginStatus = (serverOrigin: string) =>
  useQuery({
    queryKey: syncLoginStatusKey(serverOrigin),
    queryFn: () => getSyncLoginStatus(serverOrigin),
  });

export const useSyncServerInfo = (serverOrigin: string) =>
  useQuery({
    queryKey: ["sync", "server-info", serverOrigin],
    queryFn: () => checkSyncServer(serverOrigin),
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  });

/** Opens the server's Steam sign-in page; the result arrives later through `subscribeSyncLoginResults`. */
export const useSyncLogin = () => useMutation({ mutationFn: startSyncLogin });

export const useSyncLogout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: syncLogout,
    onSettled: (_data, _error, serverOrigin) =>
      queryClient.invalidateQueries({
        queryKey: syncLoginStatusKey(serverOrigin),
      }),
  });
};

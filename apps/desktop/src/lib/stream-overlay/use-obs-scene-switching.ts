import { useQuery } from "@tanstack/react-query";
import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { readObsSceneSwitching } from "@/lib/obs/obs-scenes";
import { useObsConnection, useObsSceneBusy } from "./use-obs-connection";

export const OBS_SWITCHING_KEY = ["stream-overlay", "obs-scene-switching"];
const POLL_MS = 5000;

/** OBS's scenes and DMM's right to switch them; undefined without OBS, or while DMM changes its scenes. */
export const useObsSceneSwitching = () => {
  const connected = useObsConnection((state) => state.status === "connected");
  const busy = useObsSceneBusy();
  const { data } = useQuery({
    queryKey: OBS_SWITCHING_KEY,
    queryFn: () => {
      const { client } = useObsConnection.getState();
      if (!client) throw new RuntimeError("OBS is not connected");
      return readObsSceneSwitching(client);
    },
    enabled: connected,
    refetchInterval: POLL_MS,
    // The next poll is the retry.
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  });
  return connected && !busy ? data : undefined;
};

import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@deadlock-mods/common/client-errors";
import { type Loadout, ownLoadoutSchema } from "@deadlock-mods/shared";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { getEnabledMods } from "@/hooks/use-bisect";
import { queryClient } from "@/lib/client";
import { useLaunchProgress } from "@/lib/launch-progress";
import logger from "@/lib/logger";
import { type State, usePersistedStore } from "@/lib/store";
import {
  getSyncLoginStatus,
  syncLoginStatusKey,
  syncRequest,
} from "@/lib/sync/sync-client";
import { subscribeSyncLoginResults } from "@/lib/sync/use-sync-auth";
import { readProfileVpkManifest } from "@/lib/tauri-commands";
import { type LocalMod, ModStatus } from "@/types/mods";
import type { VpkManifest } from "@/types/profiles";
import { buildLoadout, type LoadoutSourceMod } from "./build-loadout";
import { installedArchives } from "./installed-archives";
import { friendPlacedModIds, hasSquadWork } from "./provenance";
import { EMPTY_LOADOUT, shouldPublish } from "./should-publish";

const DEBOUNCE_MS = 5000;
const MAX_RETRIES = 5;
const MAX_RETRY_DELAY_MS = 30_000;

type PublishVariables = { origin: string; loadout: Loadout };

/** Friend skins on the active profile stay out of what is published; the skins they replaced stay in. */
const friendSkinsOnProfile = (state: State) => {
  const records = state.friendSkinRecords.filter(
    (record) => record.profileId === state.activeProfileId,
  );
  const displaced = new Set(
    records.flatMap((record) => record.displacedRemoteIds),
  );
  return {
    friendPlacedModIds: friendPlacedModIds(records),
    displacedMods: state.localMods.filter(
      (mod) =>
        displaced.has(mod.remoteId) && mod.status !== ModStatus.Installed,
    ),
  };
};

let manifestUnreadable = false;

/**
 * The manifest's VPK names, read only when a shared multi-file mod may need
 * them: undefined when none does, null when it could not be read. A failing
 * read is logged once, until a read succeeds again.
 */
const readVariantManifest = async (
  state: State,
  mods: readonly LocalMod[],
): Promise<VpkManifest | undefined | null> => {
  if (
    !state.shareSkins ||
    !mods.some((mod) => (mod.downloads?.length ?? 0) > 1)
  ) {
    return undefined;
  }
  const folder = state.getActiveProfile()?.folderName ?? null;
  try {
    const manifest = await readProfileVpkManifest(folder);
    manifestUnreadable = false;
    return manifest;
  } catch (error) {
    if (!manifestUnreadable) {
      manifestUnreadable = true;
      logger
        .withMetadata({ profileFolder: folder })
        .withError(error)
        .warn(
          "Publishing recorded file choices: the profile manifest is unreadable",
        );
    }
    return null;
  }
};

/** Publishes the archives a multi-file mod really has installed when its recorded selection is missing or out of date. */
const withInstalledVariants =
  (manifest: VpkManifest | undefined) =>
  (mod: LocalMod): LoadoutSourceMod => {
    const archives = installedArchives(
      mod,
      manifest?.mods[mod.remoteId]?.originalVpkNames,
    );
    return archives
      ? { ...mod, selectedDownloads: archives.map((name) => ({ name })) }
      : mod;
  };

const putLoadout = (origin: string, loadout: Loadout) =>
  syncRequest(origin, "PUT", "/v1/loadout", ownLoadoutSchema, { loadout });

/** One attempt, never rejects: used while leaving a server, where a failure must not block. */
export const clearRemoteLoadout = async (origin: string): Promise<void> => {
  try {
    await putLoadout(origin, EMPTY_LOADOUT);
  } catch (error) {
    logger
      .withMetadata({ origin })
      .withError(error)
      .warn("Could not clear the loadout before leaving the server");
  }
};

type LaunchSnapshot = ReturnType<typeof useLaunchProgress.getState>;

const isRandomizerPending = ({ progress }: LaunchSnapshot): boolean =>
  progress?.current === "randomizingSkins" ||
  progress?.current === "randomizingMods";

const isRetryable = (error: Error): boolean =>
  !(
    error instanceof UnauthorizedError ||
    error instanceof ForbiddenError ||
    error instanceof NotFoundError ||
    error instanceof ValidationError
  );

export const isSignedIn = (origin: string): Promise<boolean> =>
  queryClient
    .fetchQuery({
      queryKey: syncLoginStatusKey(origin),
      queryFn: () => getSyncLoginStatus(origin),
      staleTime: 0,
    })
    .then((status) => status.signedIn)
    .catch((error) => {
      logger
        .withMetadata({ origin })
        .withError(error)
        .warn("Could not read the sync login status");
      return false;
    });

/** One publishing pass; `lastPublished` holds what each origin was last sent. */
export const syncLoadout = async (
  lastPublished: Map<string, Loadout>,
  publish: (variables: PublishVariables) => Promise<void>,
): Promise<void> => {
  const state = usePersistedStore.getState();
  const { syncServerUrl } = state;
  // An origin published to earlier still needs its clear.
  if (
    !hasSquadWork(syncServerUrl, state.friendSkinRecords) &&
    lastPublished.size === 0
  ) {
    return;
  }
  const signedIn =
    syncServerUrl !== null &&
    (state.shareSkins || !lastPublished.has(syncServerUrl))
      ? await isSignedIn(syncServerUrl)
      : false;
  const onProfile = friendSkinsOnProfile(state);
  const mods = getEnabledMods(state);
  const manifest = await readVariantManifest(state, [
    ...mods,
    ...onProfile.displacedMods,
  ]);
  const withVariants =
    manifest === null
      ? (mod: LocalMod): LoadoutSourceMod => mod
      : withInstalledVariants(manifest);
  const { loadout } = buildLoadout({
    mods: mods.map(withVariants),
    friendPlacedModIds: onProfile.friendPlacedModIds,
    displacedMods: onProfile.displacedMods.map(withVariants),
    mainHeroes: state.mainHeroes,
  });
  const plan = shouldPublish({
    syncServerUrl: state.syncServerUrl,
    shareSkins: state.shareSkins,
    signedIn,
    builtLoadout: loadout,
    lastPublished,
    gameLaunchRandomizerPending: isRandomizerPending(
      useLaunchProgress.getState(),
    ),
  });
  for (const origin of plan.clear) {
    if (await isSignedIn(origin)) {
      await publish({ origin, loadout: EMPTY_LOADOUT });
    }
    lastPublished.set(origin, EMPTY_LOADOUT);
  }
  if (plan.publish) await publish(plan.publish);
};

/** Keeps the active profile's shared skins on the sync server up to date. */
export const usePublishLoadout = () => {
  const lastPublished = useRef(new Map<string, Loadout>());
  const { mutateAsync } = useMutation({
    mutationKey: ["sync", "publish-loadout"],
    mutationFn: ({ origin, loadout }: PublishVariables) =>
      putLoadout(origin, loadout),
    meta: { skipGlobalErrorHandler: true },
    retry: (failureCount, error) =>
      failureCount < MAX_RETRIES && isRetryable(error),
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, MAX_RETRY_DELAY_MS),
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let stale = false;

    const publish = async (variables: PublishVariables) => {
      try {
        await mutateAsync(variables);
        lastPublished.current.set(variables.origin, variables.loadout);
      } catch (error) {
        logger
          .withMetadata({ origin: variables.origin })
          .withError(error)
          .warn("Could not publish the loadout");
      }
    };

    const run = async () => {
      if (running) {
        stale = true;
        return;
      }
      running = true;
      try {
        await syncLoadout(lastPublished.current, publish);
      } catch (error) {
        logger.withError(error).error("Publishing the loadout failed");
      } finally {
        running = false;
        if (stale) {
          stale = false;
          schedule();
        }
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void run(), DEBOUNCE_MS);
    };

    const unsubscribeStore = usePersistedStore.subscribe((state, previous) => {
      if (
        state.localMods !== previous.localMods ||
        state.profiles !== previous.profiles ||
        state.activeProfileId !== previous.activeProfileId ||
        state.syncServerUrl !== previous.syncServerUrl ||
        state.shareSkins !== previous.shareSkins ||
        state.friendSkinRecords !== previous.friendSkinRecords ||
        state.mainHeroes !== previous.mainHeroes
      ) {
        schedule();
      }
    });
    const unsubscribeLaunch = useLaunchProgress.subscribe((state, previous) => {
      if (isRandomizerPending(previous) && !isRandomizerPending(state)) {
        schedule();
      }
    });
    const unsubscribeLogin = subscribeSyncLoginResults((result) => {
      // A new sign-in may be another account, so the old publish says nothing about it.
      lastPublished.current.delete(result.server);
      schedule();
    });
    schedule();

    return () => {
      clearTimeout(timer);
      unsubscribeStore();
      unsubscribeLaunch();
      unsubscribeLogin();
    };
  }, [mutateAsync]);
};

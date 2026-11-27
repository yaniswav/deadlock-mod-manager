export const CLEAR_TIMEOUT_MS = 3000;

type LeaveSyncServerDeps = {
  clearLoadout: (origin: string) => Promise<void>;
  signOut: (origin: string) => Promise<void>;
  clearTimeoutMs?: number;
};

/** Empties the user's loadout on `origin` while the token still exists, then signs out of it. */
export const leaveSyncServer = async (
  origin: string,
  {
    clearLoadout,
    signOut,
    clearTimeoutMs = CLEAR_TIMEOUT_MS,
  }: LeaveSyncServerDeps,
): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, clearTimeoutMs);
  });
  try {
    await Promise.race([clearLoadout(origin), timedOut]);
  } catch {
    // Best effort: a failing or dead server must not keep the user signed in.
  } finally {
    clearTimeout(timer);
  }
  await signOut(origin);
};

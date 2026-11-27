export const GAME_STATUS_HEARTBEAT_MS = 60_000;

export type SentGameStatus = { origin: string; inGame: boolean; at: number };

export type ShouldSendGameStatusInput = {
  syncServerUrl: string | null;
  showWhenInGame: boolean;
  /** Signed in to `syncServerUrl`. */
  signedIn: boolean;
  gameRunning: boolean;
  lastSent: SentGameStatus | null;
  now: number;
};

export type GameStatusPlan = {
  send: { origin: string; inGame: boolean } | null;
  /** An origin still showing the user in game that they no longer publish to. */
  clear: string | null;
};

export const shouldSendGameStatus = ({
  syncServerUrl,
  showWhenInGame,
  signedIn,
  gameRunning,
  lastSent,
  now,
}: ShouldSendGameStatusInput): GameStatusPlan => {
  const clear =
    lastSent?.inGame && lastSent.origin !== syncServerUrl
      ? lastSent.origin
      : null;
  if (syncServerUrl === null || !signedIn) return { send: null, clear };

  const inGame = showWhenInGame && gameRunning;
  const known = lastSent?.origin === syncServerUrl ? lastSent : null;
  const changed = inGame !== (known?.inGame ?? false);
  const stale =
    inGame && known !== null && now - known.at >= GAME_STATUS_HEARTBEAT_MS;
  return {
    send: changed || stale ? { origin: syncServerUrl, inGame } : null,
    clear,
  };
};

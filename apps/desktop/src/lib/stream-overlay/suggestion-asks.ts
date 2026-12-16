/** How often chat asked for a mod with `!suggest`, kept after Clear. */
export type SuggestionAsk = {
  count: number;
  /** Separate streams the mod was asked in. */
  streams: number;
  /** Unix ms. */
  lastAt: number;
};

export type SuggestionAsks = Record<string, SuggestionAsk>;

/** A quieter stretch than this between two asks starts a new stream. */
export const STREAM_GAP_MS = 4 * 60 * 60 * 1000;
export const MAX_SUGGESTION_ASKS = 200;

export const isNewAsk = (lastAt: number | undefined, now: number) =>
  lastAt === undefined || now - lastAt >= STREAM_GAP_MS;

export const recordSuggestionAsk = (
  asks: Readonly<SuggestionAsks>,
  remoteId: string,
  at: number,
) => {
  const previous = asks[remoteId];
  const next = {
    ...asks,
    [remoteId]: {
      count: (previous?.count ?? 0) + 1,
      streams:
        (previous?.streams ?? 0) + (isNewAsk(previous?.lastAt, at) ? 1 : 0),
      lastAt: at,
    },
  };
  const ids = Object.keys(next);
  if (ids.length <= MAX_SUGGESTION_ASKS) return next;
  const kept = ids
    .sort((a, b) => next[b].lastAt - next[a].lastAt)
    .slice(0, MAX_SUGGESTION_ASKS);
  return Object.fromEntries(kept.map((id) => [id, next[id]]));
};

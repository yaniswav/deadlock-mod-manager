const sameHeroes = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((hero, index) => hero === b[index]);

/** An empty list only goes out to take back mains the server may still show: older servers refuse it. */
export const shouldSendMains = (
  mains: readonly string[],
  lastSent: readonly string[] | undefined,
  clearedThisSession: boolean,
): boolean => {
  if (lastSent !== undefined && sameHeroes(lastSent, mains)) return false;
  return mains.length > 0 || clearedThisSession || (lastSent?.length ?? 0) > 0;
};

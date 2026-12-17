import { DeadlockHeroes } from "@deadlock-mods/shared";
import { useMemo } from "react";
import { useIsHeroAvailable } from "@/hooks/use-player-stats";

/** Every hero a select screen offers, by name; a picked hero the catalog hides stays, so it can be unpicked. */
export const useSelectableHeroes = (picked: readonly string[]) => {
  const isHeroAvailable = useIsHeroAvailable();
  return useMemo(
    () =>
      [
        ...new Set([
          ...Object.values(DeadlockHeroes).filter(isHeroAvailable),
          ...picked,
        ]),
      ].sort((a, b) => a.localeCompare(b)),
    [isHeroAvailable, picked],
  );
};

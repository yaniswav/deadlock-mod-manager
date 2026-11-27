import { normalizeHero } from "@deadlock-mods/shared";

/** A member's mains as hero names, each once; empty when they picked none or the server does not say. */
export const memberMains = (
  mains: readonly string[] | null | undefined,
): string[] => [
  ...new Set((mains ?? []).map((hero) => normalizeHero(hero) ?? hero)),
];

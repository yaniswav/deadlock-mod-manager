import type { DeadlockHero } from "@/lib/deadlock-api";
import { MAX_PARTY_SIZE } from "@/lib/stats/party";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboard } from "@/types/generated/LiveScoreboard";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

export interface BuildSelection {
  heroId: number | null;
  enemyIds: number[];
}

const localIn = (side: LiveScoreboardPlayer[]) =>
  side.find((player) => player.isLocal);

type HeroByName = (name: string) => DeadlockHero | undefined;

/**
 * What the live board says about the Builds page's pickers, or `null` when it
 * cannot tell. `heroId` is `null` when only the enemies were recognised.
 */
export const livePrefill = (
  live: LiveBoard,
  heroesById: Map<number, DeadlockHero>,
  heroByName: HeroByName,
): BuildSelection | null =>
  live.board && (live.phase === "pregame" || live.phase === "inProgress")
    ? boardPrefill(live.board, heroesById, heroByName)
    : null;

/** {@link livePrefill} for a board already known to be the match on screen. */
export const boardPrefill = (
  board: LiveScoreboard,
  heroesById: Map<number, DeadlockHero>,
  heroByName: HeroByName,
): BuildSelection | null => {
  // `friendly` is the Hidden King until the local player appears, so only
  // the local player tells the sides apart.
  const local = localIn(board.friendly) ?? localIn(board.enemy);
  if (!local) return null;
  const enemies = localIn(board.friendly) ? board.enemy : board.friendly;

  const heroIdOf = (player: LiveScoreboardPlayer) =>
    (
      (player.heroId === null ? undefined : heroesById.get(player.heroId)) ??
      (player.heroName === null ? undefined : heroByName(player.heroName))
    )?.id;

  const heroId = heroIdOf(local) ?? null;
  const enemyIds = [
    ...new Set(
      enemies.flatMap((player) => {
        const id = heroIdOf(player);
        return id === undefined || id === heroId ? [] : [id];
      }),
    ),
  ].slice(0, MAX_PARTY_SIZE);

  if (heroId === null && enemyIds.length === 0) return null;
  return { heroId, enemyIds };
};

/**
 * The selection after taking what the bridge recognised, keeping the manual
 * hero or enemies it could not read. `null` when nothing would change.
 */
export const applyPrefill = (
  selection: BuildSelection,
  prefill: BuildSelection,
): BuildSelection | null => {
  const heroId = prefill.heroId ?? selection.heroId;
  const enemyIds = (
    prefill.enemyIds.length > 0 ? prefill.enemyIds : selection.enemyIds
  ).filter((id) => id !== heroId);
  const unchanged =
    heroId === selection.heroId &&
    enemyIds.length === selection.enemyIds.length &&
    enemyIds.every((id) => selection.enemyIds.includes(id));
  return unchanged ? null : { heroId, enemyIds };
};

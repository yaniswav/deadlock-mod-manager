import { type DeadlockHeroes, normalizeHero } from "@deadlock-mods/shared";
import type { GameActivitySnapshot } from "@/lib/tauri-commands";

type LiveHeroInput = {
  activity:
    | Pick<GameActivitySnapshot, "heroKey" | "hideoutHeroKey">
    | undefined;
  inMatch: boolean;
  /** The top bar's name for the local hero; a skin can rename it. */
  boardName: string | null | undefined;
};

/**
 * The heroes behind the names skins gave them. The log names the hero only late
 * in the loading screen and forgets it after the match; the board's name stays.
 */
const renamedHeroes = new Map<string, DeadlockHeroes>();

/** The hero on screen. */
export const liveHeroKey = ({
  activity,
  inMatch,
  boardName,
}: LiveHeroInput): DeadlockHeroes | null => {
  const matchHero = normalizeHero(activity?.heroKey);
  if (inMatch && matchHero && boardName && !normalizeHero(boardName)) {
    renamedHeroes.set(boardName, matchHero);
  }
  return (
    matchHero ??
    // The log can lag behind the board into a match, still on the hideout's hero.
    (inMatch ? null : normalizeHero(activity?.hideoutHeroKey)) ??
    normalizeHero(boardName) ??
    (boardName ? renamedHeroes.get(boardName) : undefined) ??
    null
  );
};

/**
 * The local hero on the Stats page's board. After a match that is still the
 * finished match's board, whatever hero the player is on by then.
 */
export const boardHeroKey = ({ activity, inMatch, boardName }: LiveHeroInput) =>
  liveHeroKey({
    activity: inMatch ? activity : undefined,
    inMatch: true,
    boardName,
  });

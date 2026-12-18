import { normalizeHero } from "@deadlock-mods/shared";
import type { GameActivitySnapshot } from "@/lib/tauri-commands";

type LiveHeroInput = {
  activity:
    | Pick<GameActivitySnapshot, "heroKey" | "hideoutHeroKey">
    | undefined;
  inMatch: boolean;
  /** The top bar's name for the local hero; a skin can rename it. */
  boardName: string | null | undefined;
};

/** The hero on screen. */
export const liveHeroKey = ({ activity, inMatch, boardName }: LiveHeroInput) =>
  normalizeHero(activity?.heroKey) ??
  // The log can lag behind the board into a match, still on the hideout's hero.
  (inMatch ? null : normalizeHero(activity?.hideoutHeroKey)) ??
  normalizeHero(boardName);

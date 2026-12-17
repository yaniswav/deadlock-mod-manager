import { toast } from "@deadlock-mods/ui/components/sonner";
import type { TFunction } from "i18next";
import i18n from "@/lib/i18n";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import { logStreamActivity } from "./stream-activity";
import type { HeroVote } from "./types";
import { challengers, openVote } from "./vote";
import { groupHeroVotes, listHeroes, openGroupVote } from "./vote-group";
import { useStreamVote } from "./vote-store";

const logger = createLogger("stream-overlay");

/** Opens one vote on several heroes at once; a single hero gets a plain vote. False when no hero can be voted on. */
export const startStreamGroupVote = (
  votes: readonly HeroVote[],
  auto: boolean,
  t: TFunction,
): boolean => {
  const heroes = groupHeroVotes(votes);
  const [lead] = heroes;
  if (!lead) return false;
  const at = Date.now();
  const store = usePersistedStore.getState();
  const id = crypto.randomUUID();
  const { durationS } = store.streamAutoVote;
  const vote =
    heroes.length > 1
      ? openGroupVote({ id, lead, heroes, durationS, now: at })
      : openVote({ id, ...lead, durationS, now: at });
  useStreamVote.setState({ vote });
  store.setStreamLastVotedHero(lead.heroKey);
  store.recordStreamSkinOffers(
    heroes.flatMap((hero) => challengers(hero)),
    at,
  );
  const names = listHeroes(
    heroes.map((hero) => hero.heroKey),
    i18n.language,
  );
  logger
    .withMetadata({ heroes: heroes.length, auto })
    .info(
      heroes.length > 1 ? "Vote on several heroes started" : "Vote started",
    );
  if (auto) toast.info(t("streamOverlay.autoVote.started", { hero: names }));
  for (const hero of heroes) {
    logStreamActivity({ at, kind: "voteStarted", hero: hero.heroKey, auto });
  }
  return true;
};

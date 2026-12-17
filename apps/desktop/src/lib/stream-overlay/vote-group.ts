import { MAX_GROUP_HEROES } from "./constants";
import type { HeroVote, OpenVote } from "./types";
import { openVote } from "./vote";

// Chat commands a hero's name must not take over.
const RESERVED_COMMANDS: ReadonlySet<string> = new Set(["skin", "suggest"]);
const HERO_ID_SEPARATOR = ":";

/** The id the overlay page posts one hero's result under. */
export const heroVoteId = (voteId: string, heroKey: string) =>
  `${voteId}${HERO_ID_SEPARATOR}${heroKey}`;

/** The vote a result id belongs to, a hero's own included. */
export const voteSessionOf = (voteId: string) =>
  voteId.split(HERO_ID_SEPARATOR)[0];

/** Chat's word for a hero, as in `!ladygeist 2`. */
export const heroCommand = (heroKey: string) =>
  heroKey.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The heroes one "all at once" vote takes: each needs its own command. */
export const groupHeroVotes = (votes: readonly HeroVote[]): HeroVote[] => {
  const taken = new Set(RESERVED_COMMANDS);
  return votes
    .filter((vote) => {
      const command = heroCommand(vote.heroKey);
      if (command === "" || taken.has(command)) return false;
      taken.add(command);
      return true;
    })
    .slice(0, MAX_GROUP_HEROES);
};

/** Heroes for a sentence: "Haze, Mina and Violet". */
export const listHeroes = (heroKeys: readonly string[], language: string) =>
  new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(
    heroKeys,
  );

export const openGroupVote = ({
  id,
  lead,
  heroes,
  durationS,
  now,
}: {
  id: string;
  /** The first of `heroes`. */
  lead: HeroVote;
  heroes: HeroVote[];
  durationS: number;
  now: number;
}): OpenVote => ({
  ...openVote({ id, ...lead, durationS, now }),
  group: { heroes, done: [] },
});

const groupHero = (vote: OpenVote, voteId: string) => {
  const { group } = vote;
  if (!group) return null;
  return (
    group.heroes.find(
      (hero) =>
        heroVoteId(vote.id, hero.heroKey) === voteId &&
        !group.done.includes(hero.heroKey),
    ) ?? null
  );
};

/** The vote a result under `voteId` answers, as a single vote; null when none waits for it. */
export const heroVoteOf = (vote: OpenVote, voteId: string): OpenVote | null => {
  if (!vote.group) return vote.id === voteId ? vote : null;
  const hero = groupHero(vote, voteId);
  if (!hero) return null;
  const heroVote: OpenVote = {
    id: voteId,
    heroKey: hero.heroKey,
    remoteIds: hero.remoteIds,
    champion: hero.champion,
    endsAt: vote.endsAt,
  };
  if (vote.restored) heroVote.restored = true;
  return heroVote;
};

/** The vote once `voteId` has its result; null once nothing is left to count. Call after `heroVoteOf` found it. */
export const withHeroResult = (
  vote: OpenVote,
  voteId: string,
): OpenVote | null => {
  const hero = groupHero(vote, voteId);
  if (!vote.group || !hero) return null;
  const done = [...vote.group.done, hero.heroKey];
  return done.length >= vote.group.heroes.length
    ? null
    : { ...vote, group: { ...vote.group, done } };
};

/** Each hero still waiting for its result, as a single vote. */
export const pendingHeroVotes = (vote: OpenVote): OpenVote[] =>
  vote.group
    ? vote.group.heroes.flatMap((hero) => {
        const pending = heroVoteOf(vote, heroVoteId(vote.id, hero.heroKey));
        return pending ? [pending] : [];
      })
    : [vote];

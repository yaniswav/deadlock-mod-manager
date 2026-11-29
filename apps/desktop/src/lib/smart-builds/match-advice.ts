import type { KeyItem } from "@/lib/smart-builds/recommend";
import type { MatchMetadata, MatchMetadataPlayer } from "@/lib/stats/api";
import type { Purchase } from "@/lib/stats/match-analysis";
import type { RankRange } from "@/lib/stats/party";

type TierRange = NonNullable<RankRange>;

// Sentinel to Ritualist: the range the recommendation thresholds were measured on.
export const DEFAULT_RANK_RANGE: TierRange = { minTier: 4, maxTier: 6 };

const MAX_TIER = 11;

/** The match's average tier, one tier either side: as wide as the default range. */
export const matchRankRange = (match: MatchMetadata["match_info"]) => {
  const badges = [match.average_badge_team0, match.average_badge_team1].filter(
    (badge): badge is number => badge !== null && badge > 0,
  );
  if (badges.length === 0) {
    return { range: DEFAULT_RANK_RANGE, fromMatch: false };
  }
  const mean = badges.reduce((sum, badge) => sum + badge, 0) / badges.length;
  const tier = Math.floor(mean / 10);
  return {
    range: {
      minTier: Math.max(0, tier - 1),
      maxTier: Math.min(MAX_TIER, tier + 1),
    },
    fromMatch: true,
  };
};

export const enemyHeroIds = (
  players: MatchMetadataPlayer[],
  me: MatchMetadataPlayer,
): number[] =>
  players
    .filter((player) => player.team !== me.team)
    .map((player) => player.hero_id);

/** When each key item was first bought, and sold if its last copy was. */
export const keyItemPurchases = (keys: KeyItem[], bought: Purchase[]) =>
  keys.map(({ itemId }) => {
    const copies = bought.filter((purchase) => purchase.item.id === itemId);
    return {
      itemId,
      boughtAt: copies.at(0)?.time ?? null,
      soldAt: copies.at(-1)?.soldAt ?? null,
    };
  });

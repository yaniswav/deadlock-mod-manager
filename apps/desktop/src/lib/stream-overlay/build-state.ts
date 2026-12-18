import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";
import { tikFinityPortOf, twitchChannelOf } from "./channel";
import { DEFAULT_OVERLAY_SCENES } from "./constants";
import { backdropView, clampLayouts, clampTheme } from "./overlay-style";
import { socialStreamTargetOf } from "./social-stream-settings";
import { testAllowed } from "./stream-test";
import { heroCommand, heroVoteId } from "./vote-group";
import type {
  OverlayBoard,
  OverlayInputs,
  OverlayLive,
  OverlayPhase,
  OverlaySkin,
  OverlayVote,
  SkinCard,
  StreamOverlayState,
} from "./types";

const IN_MATCH: ReadonlySet<OverlayPhase> = new Set([
  "loading",
  "match",
  "postgame",
]);

/** OBS loads these from the open web; local paths and other schemes stay home. */
const httpsOrNull = (url: string | null | undefined): string | null =>
  url?.startsWith("https://") ? url : null;

const coverImage = (skin: OverlaySkin) =>
  httpsOrNull(skin.thumbnailUrl || skin.images[0]);

/** NSFW skins go out without anything that would show or name them. */
export const skinCard = (heroName: string, skin: OverlaySkin): SkinCard =>
  skin.isNSFW
    ? {
        heroName,
        name: null,
        author: null,
        image: null,
        url: null,
        nsfw: true,
      }
    : {
        heroName,
        name: skin.name,
        author: skin.author || null,
        image: coverImage(skin),
        url: httpsOrNull(skin.remoteUrl),
        nsfw: false,
      };

const soulsOf = (players: readonly LiveScoreboardPlayer[]): number | null => {
  const known = players.flatMap((player) =>
    player.souls === null ? [] : [player.souls],
  );
  return known.length ? known.reduce((sum, souls) => sum + souls, 0) : null;
};

/** Field by field, so nothing about the other players leaves the app. */
const overlayLive = (
  board: OverlayBoard,
  heroName: string | null,
): OverlayLive => {
  const me = board.friendly.find((player) => player.isLocal);
  return {
    heroName,
    kills: me?.kills ?? null,
    deaths: me?.deaths ?? null,
    assists: me?.assists ?? null,
    souls: me?.souls ?? null,
    level: me?.level ?? null,
    clockSeconds: board.clockSeconds,
    teamSouls: soulsOf(board.friendly),
    enemySouls: soulsOf(board.enemy),
  };
};

const overlayVote = (
  vote: NonNullable<OverlayInputs["vote"]>,
  hiddenSkinLabel: string,
): OverlayVote => {
  const options = (remoteIds: readonly string[]) =>
    remoteIds.map((remoteId) => {
      const skin = vote.skins.get(remoteId);
      return !skin || skin.isNSFW
        ? { label: hiddenSkinLabel, image: null }
        : { label: skin.name, image: coverImage(skin) };
    });
  const { open } = vote;
  const counted = (voteId: string) => {
    const tallies = vote.counted[voteId]?.tallies;
    return tallies && { counted: tallies };
  };
  return {
    id: open.id,
    heroName: open.heroKey,
    endsAt: open.endsAt,
    options: options(open.remoteIds),
    champion: open.champion,
    ...counted(open.id),
    ...(vote.step && { step: vote.step }),
    ...(open.group && {
      heroes: open.group.heroes.map((hero) => (Object.assign({
	id: heroVoteId(open.id, hero.heroKey),
	heroName: hero.heroKey,
	command: heroCommand(hero.heroKey),
	options: options(hero.remoteIds),
	champion: hero.champion
}, counted(heroVoteId(open.id, hero.heroKey))))),
    }),
  };
};

/** The snapshot the overlay page renders. A widget that is off sends nothing. */
export const buildOverlayState = ({
  phase,
  board,
  heroKey,
  worn,
  next,
  rank,
  session,
  vote,
  widgets,
  scenes,
  layouts,
  theme,
  backdrop,
  test,
  moment,
  show,
  twitchChannel,
  tiktok,
  socialStream,
  hiddenSkinLabel,
  chatPick,
  labels,
}: OverlayInputs): StreamOverlayState => {
  const hero = phase === "offline" ? null : heroKey;
  return {
    v: 1,
    phase,
    widgets,
    twitchChannel: twitchChannelOf(twitchChannel),
    tiktok: tiktok.enabled ? { port: tikFinityPortOf(tiktok.port) } : null,
    socialStream: socialStreamTargetOf(socialStream),
    live:
      widgets.live && IN_MATCH.has(phase) && board
        ? overlayLive(board, hero)
        : null,
    // !skin in chat reads this card too; the page shows it only with the widget on.
    skin:
      (widgets.skin || widgets.chatSkin) && hero && worn
        ? skinCard(hero, worn)
        : null,
    nextSkin:
      widgets.nextSkin && hero && next
        ? { ...skinCard(hero, next.skin), timing: next.timing }
        : null,
    rank: widgets.rank ? rank : null,
    session: widgets.session ? session : null,
    vote: widgets.vote && vote ? overlayVote(vote, hiddenSkinLabel) : null,
    chatPick:
      widgets.chatSkin &&
      hero &&
      chatPick &&
      !chatPick.skin.isNSFW &&
      phase === "match"
        ? { ...skinCard(hero, chatPick.skin), id: chatPick.id }
        : null,
    scenes: widgets.scenes ? scenes : DEFAULT_OVERLAY_SCENES,
    layouts: clampLayouts(layouts),
    theme: clampTheme(theme),
    backdrop: backdropView(backdrop),
    test:
      test && testAllowed(test.kind, { phase, voteOpen: vote !== null })
        ? test
        : null,
    moment:
      widgets.live ||
      Object.values(show).some(
        (when) => when === "onKill" || when === "onDeath",
      )
        ? moment
        : null,
    show,
    labels,
  };
};

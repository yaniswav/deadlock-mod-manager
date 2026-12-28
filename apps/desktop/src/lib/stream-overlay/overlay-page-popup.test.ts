import { describe, expect, it } from "bun:test";
import { slice } from "./overlay-page-chat.test-support";

type PagePopup = {
  shown: string[];
  askSkin: () => void;
  readPick: () => void;
  setVote: (open: boolean) => void;
};

/** The page's popup code with a vote at `voteY`, the popup at 35. */
const loadPopup = (layout: string, voteY = 35): PagePopup => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(
    "layout",
    "voteY",
    `
    const shown = [];
    const editMode = false, soloWidget = null;
    const POPUP_COOLDOWN_MS = 20000, POPUP_MS = 8000;
    let popupShownAt = -Infinity, popupHideAt = 0, popupHoldsChatPick = false;
    const shownChatPicks = new Set();
    const snapshot = { skin: { name: "worn" }, chatPick: { id: 1, name: "pick" } };
    const layouts = { [layout]: { vote: { x: 4, y: voteY }, skinPopup: { x: 4, y: 35 } } };
    const slot = { classList: { contains: () => false } };
    const ui = {
      vote: { hidden: true },
      slots: { get: () => slot },
      popup: { root: { hidden: true, classList: { remove: () => {} } } },
    };
    const flagOn = () => true;
    const isRecord = (value) => typeof value === "object" && value !== null;
    const label = (key) => key;
    const fillSkinCard = (card, skin) => shown.push(skin.name);
    ${slice("function popupSkin(", "\nfunction hidePopup")}
    return {
      shown,
      askSkin: showSkinPopup,
      readPick: showChatPick,
      setVote: (open) => { ui.vote.hidden = !open; },
    };
  `,
  );
  return build(layout, voteY);
};

describe("the !skin popup and a vote at the same place", () => {
  it("waits for the vote to go, without using up !skin or chat's pick", () => {
    const page = loadPopup("vertical");
    page.setVote(true);
    page.askSkin();
    page.readPick();
    expect(page.shown).toEqual([]);

    page.setVote(false);
    page.askSkin();
    page.readPick();
    expect(page.shown).toEqual(["worn", "pick"]);
  });

  it("still shows during a vote placed elsewhere", () => {
    for (const page of [loadPopup("vertical", 60), loadPopup("horizontal")]) {
      page.setVote(true);
      page.askSkin();
      expect(page.shown).toEqual(["worn"]);
    }
  });
});

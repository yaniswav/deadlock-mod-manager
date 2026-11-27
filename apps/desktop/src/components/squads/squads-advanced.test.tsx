import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

const noop = () => undefined;
const state = {
  shareSkins: true,
  setShareSkins: noop,
  showWhenInGame: true,
  setShowWhenInGame: noop,
  mainHeroes: [],
  mainPriorities: {},
  setMainHeroes: noop,
  receptionDefault: "auto",
  setReceptionDefault: noop,
  onlyWhenOnline: false,
  setOnlyWhenOnline: noop,
  allowNsfwFromSquads: false,
  setAllowNsfwFromSquads: noop,
  launchMissingSkins: "ask",
  setLaunchMissingSkins: noop,
  dismissedFriendSkins: {},
  forgetFriendSkinDismissals: noop,
  syncDisplayName: "Me",
  memberReception: {},
  setMemberReception: noop,
};
const squad = {
  id: "s1",
  name: "Squad One",
  members: [
    { steamId: "me", sharesSkins: true },
    { steamId: "friend", displayName: "Friend", sharesSkins: true },
  ],
};
const idle = { isPending: false, mutate: noop };

mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (value: typeof state) => T): T =>
    select(state),
}));
mock.module("@/lib/squads/use-squads", () => ({
  useSquads: () => ({ data: [squad] }),
  useSetSquadSharing: () => idle,
  useSquadsSignOut: () => noop,
  useUpdateDisplayName: () => idle,
}));
mock.module("@/lib/sync/use-sync-auth", () => ({
  useSyncLoginStatus: () => ({ data: { steamId: "me" } }),
}));
mock.module("@/lib/squads/use-change-sync-server", () => ({
  useChangeSyncServer: () => idle,
}));
mock.module("@/lib/squads/use-mod-names", () => ({
  useModNames: () => noop,
}));
mock.module("./edit-main-heroes-dialog", () => ({
  EditMainHeroesDialog: () => null,
}));
mock.module("./confirm-squad-action-dialog", () => ({
  ConfirmSquadActionDialog: () => null,
}));
mock.module("./main-hero-roster", () => ({ MainHeroRoster: () => null }));
mock.module("@/components/heroes/hero-icon", () => ({ HeroIcon: () => null }));

type ControlProps = { id?: string; children?: ReactNode };
const passThrough = ({ children }: ControlProps) => <>{children}</>;
const Control = ({ id, children }: ControlProps) => (
  <button id={id} type='button'>
    {children}
  </button>
);
mock.module("@deadlock-mods/ui/components/button", () => ({ Button: Control }));
mock.module("@deadlock-mods/ui/components/switch", () => ({ Switch: Control }));
mock.module("@deadlock-mods/ui/components/input", () => ({
  Input: ({ id }: ControlProps) => <input id={id} />,
}));
mock.module("@deadlock-mods/ui/components/label", () => ({
  Label: passThrough,
}));
mock.module("@deadlock-mods/ui/components/skeleton", () => ({
  Skeleton: () => null,
}));
mock.module("@deadlock-mods/ui/components/collapsible", () => ({
  Collapsible: passThrough,
  CollapsibleContent: passThrough,
  CollapsibleTrigger: passThrough,
}));
mock.module("@deadlock-mods/ui/components/select", () => ({
  Select: passThrough,
  SelectContent: () => null,
  SelectItem: passThrough,
  SelectTrigger: Control,
  SelectValue: () => null,
}));

const { AdvancedSharing } = await import("./advanced-sharing");
const { AdvancedReceiving } = await import("./advanced-receiving");
const { AdvancedAccount } = await import("./advanced-account");
const { SquadsAdvanced } = await import("./squads-advanced");

const ORIGIN = "https://sync.example.com";
const SECTIONS = {
  sharing: {
    element: <AdvancedSharing serverOrigin={ORIGIN} steamId='me' />,
    settings: [
      'id="toggle-share-skins"',
      'id="share-skins-s1"',
      'id="toggle-show-when-in-game"',
      'id="squads-edit-main-heroes"',
    ],
  },
  receiving: {
    element: <AdvancedReceiving serverOrigin={ORIGIN} signedIn />,
    settings: [
      'id="select-squads-reception-default"',
      'id="toggle-squads-only-when-online"',
      'id="toggle-allow-nsfw-from-squads"',
      'id="select-squads-launch-missing-skins"',
      en.squads.advanced.perFriend,
      en.squads.advanced.refused,
    ],
  },
  account: {
    element: <AdvancedAccount serverOrigin={ORIGIN} signedIn />,
    settings: [
      'id="squads-display-name"',
      'id="squads-sign-out"',
      'id="squads-change-server"',
      "knows about you",
    ],
  },
};

const render = async (element: ReactElement) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>{element}</I18nextProvider>,
  );
};

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("squads advanced sections", () => {
  it("shows the three sections once each", async () => {
    const html = await render(
      <SquadsAdvanced serverOrigin={ORIGIN} steamId='me' />,
    );

    expect(
      Object.keys(SECTIONS).map((name) =>
        count(html, `id="squads-advanced-${name}"`),
      ),
    ).toEqual([1, 1, 1]);
  });

  it("shows every setting exactly once, in its own section", async () => {
    const sections = Object.values(SECTIONS);
    const rendered = await Promise.all(
      sections.map((section) => render(section.element)),
    );

    const settings = sections.flatMap((section, index) =>
      section.settings.map((setting) => ({ setting, index })),
    );

    expect(
      settings.map(({ setting }) => ({
        setting,
        counts: rendered.map((html) => count(html, setting)),
      })),
    ).toEqual(
      settings.map(({ setting, index }) => ({
        setting,
        counts: sections.map((_, other) => (other === index ? 1 : 0)),
      })),
    );
  });
});

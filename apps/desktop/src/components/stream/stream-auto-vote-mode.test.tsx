import { describe, expect, it, mock } from "bun:test";
import type { ReactNode } from "react";

const state = {
  streamAutoVote: { format: "single", heroMode: "predicted", heroes: [""] },
  setStreamAutoVote: () => undefined,
};

mock.module("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (value: typeof state) => T): T =>
    select(state),
}));
type ChildrenProps = { children?: ReactNode };
const Passthrough = ({ children }: ChildrenProps) => <>{children}</>;
mock.module("@deadlock-mods/ui/components/label", () => ({
  Label: ({ children }: ChildrenProps) => <label>{children}</label>,
}));
mock.module("@deadlock-mods/ui/components/select", () => ({
  Select: Passthrough,
  SelectContent: Passthrough,
  SelectItem: Passthrough,
  SelectTrigger: Passthrough,
  SelectValue: () => null,
}));
mock.module("./stream-auto-vote-heroes", () => ({
  StreamAutoVoteHeroes: () => <span>hero-list</span>,
}));

const { renderToStaticMarkup } = await import("react-dom/server");
const { StreamAutoVoteMode } = await import("./stream-auto-vote-mode");

const render = () =>
  renderToStaticMarkup(<StreamAutoVoteMode predicted={null} votable={[]} />);

describe("StreamAutoVoteMode", () => {
  it("shows the hero list instead of the hero choice for heroes in turn", () => {
    state.streamAutoVote = {
      format: "queue",
      heroMode: "predicted",
      heroes: [""],
    };

    const html = render();

    expect(html).toContain("hero-list");
    expect(html).toContain("streamOverlay.autoVote.queueFirst");
    expect(html).not.toContain("streamOverlay.autoVote.mode</label>");
  });

  it("shows the hero list with its own rule for all heroes at once", () => {
    state.streamAutoVote = {
      format: "all",
      heroMode: "predicted",
      heroes: [""],
    };

    const html = render();

    expect(html).toContain("hero-list");
    expect(html).toContain("streamOverlay.autoVote.allFirst");
    expect(html).not.toContain("streamOverlay.autoVote.mode</label>");
  });

  it("keeps the hero choice for one hero", () => {
    state.streamAutoVote = {
      format: "single",
      heroMode: "predicted",
      heroes: [""],
    };

    const html = render();

    expect(html).toContain("streamOverlay.autoVote.mode</label>");
    expect(html).not.toContain("hero-list");
  });
});

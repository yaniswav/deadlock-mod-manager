import { describe, expect, it, mock } from "bun:test";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SuggestionStatus } from "@/lib/stream-overlay/suggestion-rules";

mock.module("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ children }: { children: ReactNode }) => (
    <button type='button'>{children}</button>
  ),
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({ toast: {} }));
mock.module("react-router", () => ({ useNavigate: () => () => undefined }));
mock.module("@/lib/store", () => ({ usePersistedStore: () => undefined }));
mock.module("@/lib/stream-overlay/use-approve-suggestion", () => ({
  useApproveSuggestion: () => ({ isPending: false, mutate: () => undefined }),
}));
mock.module("@/components/squads/choose-shared-variant-button", () => ({
  ChooseSharedVariantButton: () => null,
}));

const { StreamSuggestionRow } = await import("./stream-suggestion-row");

const row = (
  suggested: "approved" | "autoApproved",
  status: SuggestionStatus,
) =>
  renderToStaticMarkup(
    <StreamSuggestionRow
      asks={undefined}
      chosen={{}}
      mod={undefined}
      status={status}
      suggestion={{
        remoteId: "1",
        name: "Skin",
        hero: "Haze",
        by: "viewer",
        platform: "twitch",
        image: null,
        at: 0,
        status: suggested,
      }}
    />,
  );

describe("StreamSuggestionRow", () => {
  it("lets the streamer settle an automatic download that failed", () => {
    const approve = "streamOverlay.suggestions.approve<";
    expect(row("autoApproved", "failed")).toContain(approve);
    expect(row("approved", "failed")).not.toContain(approve);
  });
});

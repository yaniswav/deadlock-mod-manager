import { describe, expect, it, mock } from "bun:test";

const saved: string[] = [];
const tested: string[] = [];
const state = {
  twitchChannel: "",
  setTwitchChannel: (channel: string) => {
    saved.push(channel);
  },
};
type ChannelInputProps = {
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  onBlur: () => void;
};
let draft: string | null = null;
const actualReact = await import("react");
mock.module("react", () => ({
  ...actualReact,
  useState: () => [draft, () => undefined],
}));
let channelInput: ChannelInputProps | undefined;

mock.module("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (value: typeof state) => T): T =>
    select(state),
}));
mock.module("@/lib/stream-overlay/use-chat-check", () => ({
  useChatCheck: () => ({
    check: { isPending: false, mutate: (login: string) => tested.push(login) },
    messages: [],
    listening: false,
  }),
}));
mock.module("@deadlock-mods/ui/components/input", () => ({
  Input: (props: ChannelInputProps) => {
    channelInput = props;
    return <input readOnly value={props.value} />;
  },
}));
mock.module("@deadlock-mods/ui/components/label", () => ({
  Label: () => null,
}));
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: () => null,
}));

const { renderToStaticMarkup } = await import("react-dom/server");
const { StreamTwitchChannel } = await import("./stream-twitch-channel");

describe("StreamTwitchChannel", () => {
  it("does not save the channel on each keystroke", () => {
    renderToStaticMarkup(<StreamTwitchChannel />);

    channelInput?.onChange({ target: { value: "s" } });

    expect(channelInput).toBeDefined();
    expect(saved).toEqual([]);
  });

  it("checks the channel it saves, so a typo shows at once", () => {
    const initial = draft;
    draft = "My_Channel";
    renderToStaticMarkup(<StreamTwitchChannel />);
    channelInput?.onBlur();
    draft = initial;

    expect(saved).toEqual(["My_Channel"]);
    expect(tested).toEqual(["my_channel"]);
  });
});

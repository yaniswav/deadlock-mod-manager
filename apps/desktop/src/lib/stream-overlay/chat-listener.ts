import type { ChatCheck, ChatCheckDeps, ChatProtocol } from "./chat-check";

const RETRY_MS = { first: 2000, max: 30_000 };
const noop = () => {};

export type ListenedChat = { user: string; text: string; viewerId: string };

/**
 * Keeps a chat socket open until `signal` aborts, reconnecting after 2 s, then
 * twice as long each time up to 30 s; a chat that answers starts over at 2 s.
 * A chat that refuses (a missing Twitch channel) is retried the same way.
 */
export const listenToChat = <Failure extends string>(
  url: string,
  protocol: ChatProtocol<Failure>,
  onChat: (chat: ListenedChat) => void,
  signal: AbortSignal,
  { connect, delay }: ChatCheckDeps,
) => {
  let wait = RETRY_MS.first;
  let cancelRetry = noop;
  let closeSocket = noop;

  const open = () => {
    let closed = false;
    const reconnect = () => {
      if (closed) return;
      closed = true;
      // A browser socket reports its own close, which lands back here.
      socket.close();
      if (signal.aborted) return;
      cancelRetry = delay(open, wait);
      wait = Math.min(wait * 2, RETRY_MS.max);
    };
    const check: ChatCheck<Failure> = {
      send: (line) => {
        if (!closed) socket.send(line);
      },
      listen: () => {
        wait = RETRY_MS.first;
      },
      settle: reconnect,
      // shortcut: a Twitch channel that does not exist stays joined in silence; the Stream page's Twitch test reports it.
      waitFor: () => {},
      chat: (user, text, _command, viewerId) => {
        if (!closed) onChat({ user, text, viewerId: viewerId ?? user });
      },
    };
    const socket = connect(url, {
      onOpen: () => protocol.onOpen(check),
      onData: (data) => protocol.onData(data, check),
      onClose: reconnect,
    });
    closeSocket = reconnect;
  };

  signal.addEventListener(
    "abort",
    () => {
      cancelRetry();
      closeSocket();
    },
    { once: true },
  );
  if (!signal.aborted) open();
};

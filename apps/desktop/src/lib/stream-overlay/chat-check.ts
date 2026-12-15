// How long a check waits for the socket, or for the chat to answer once it is open.
const WAIT_MS = 6000;
const LISTEN_MS = 60_000;
const CHAT_COMMAND = /^!(?:[1-4]|skin)$/;
// Chat clients append these so that a repeated "!1" passes the duplicate
// filter; the overlay page strips them the same way.
export const INVISIBLE_CHARS = /[͏​\u{E0000}]/gu;

/** Every check can fail this way; a chat may add its own failures. */
export type ChatCheckResult<Failure extends string = never> =
  | "ok"
  | "unreachable"
  | Failure;

export type ChatMessage = {
  id: number;
  user: string;
  text: string;
  command: boolean;
};

type ChatSocket = { send: (line: string) => void; close: () => void };

type ChatSocketHandlers = {
  onOpen: () => void;
  onData: (data: string) => void;
  onClose: () => void;
};

export type ChatCheckDeps = {
  connect: (url: string, handlers: ChatSocketHandlers) => ChatSocket;
  delay: (run: () => void, ms: number) => () => void;
};

export type ChatListeners = {
  signal: AbortSignal;
  onMessage: (message: ChatMessage) => void;
  onEnd: () => void;
};

/** What a chat's protocol can do with a running check; nothing happens once it is over. */
export type ChatCheck<Failure extends string> = {
  send: (line: string) => void;
  /** Resolves "ok" and passes chat on for a minute. */
  listen: () => void;
  settle: (result: ChatCheckResult<Failure>) => void;
  /** Settles `result` unless the chat answers in time. */
  waitFor: (result: ChatCheckResult<Failure>) => void;
  /** Ignored until the check listens. `viewerId` is the sender's stable id, when the chat gives one. */
  chat: (
    user: string,
    text: string,
    command: boolean,
    viewerId?: string,
  ) => void;
};

export type ChatProtocol<Failure extends string> = {
  onOpen: (check: ChatCheck<Failure>) => void;
  onData: (data: string, check: ChatCheck<Failure>) => void;
};

export const browserDeps: ChatCheckDeps = {
  connect: (url, { onOpen, onData, onClose }) => {
    const socket = new WebSocket(url);
    socket.addEventListener("open", onOpen);
    socket.addEventListener("message", (event) => onData(String(event.data)));
    socket.addEventListener("error", onClose);
    socket.addEventListener("close", onClose);
    return socket;
  },
  delay: (run, ms) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

/** A vote or `!skin`, the way the overlay page reads chat. */
export const isChatCommand = (text: string) =>
  CHAT_COMMAND.test(text.replace(INVISIBLE_CHARS, "").trim().toLowerCase());

/**
 * Opens a chat socket and lets `protocol` decide when it works. Chat then
 * reaches `onMessage` for a minute, and `onEnd` fires when that stops. A
 * socket that closes or stays silent first resolves "unreachable", and so does
 * aborting a check that still waits; aborting always closes without calling back.
 */
export const runChatCheck = <Failure extends string = never>(
  url: string,
  protocol: ChatProtocol<Failure>,
  { signal, onMessage, onEnd }: ChatListeners,
  { connect, delay }: ChatCheckDeps,
) =>
  new Promise<ChatCheckResult<Failure>>((resolve) => {
    let listening = false;
    let done = false;
    let received = 0;

    const close = () => {
      done = true;
      cancelTimer();
      signal.removeEventListener("abort", abort);
      socket.close();
    };
    const settle = (result: ChatCheckResult<Failure>) => {
      if (done) return;
      close();
      resolve(result);
    };
    const endListening = () => {
      if (done) return;
      close();
      onEnd();
    };
    const check: ChatCheck<Failure> = {
      send: (line) => {
        if (!done) socket.send(line);
      },
      listen: () => {
        if (done || listening) return;
        listening = true;
        cancelTimer();
        cancelTimer = delay(endListening, LISTEN_MS);
        resolve("ok");
      },
      settle,
      waitFor: (result) => {
        if (done) return;
        cancelTimer();
        cancelTimer = delay(() => settle(result), WAIT_MS);
      },
      chat: (user, text, command) => {
        if (done || !listening) return;
        received += 1;
        onMessage({ id: received, user, text, command });
      },
    };

    const socket = connect(url, {
      onOpen: () => protocol.onOpen(check),
      onData: (data) => protocol.onData(data, check),
      onClose: () => (listening ? endListening() : settle("unreachable")),
    });
    let cancelTimer = delay(() => settle("unreachable"), WAIT_MS);
    const abort = () => settle("unreachable");
    signal.addEventListener("abort", abort);
  });

import type { ChatCheckDeps, ChatListeners, ChatMessage } from "./chat-check";

type Handlers = Parameters<ChatCheckDeps["connect"]>[1];

/** Runs a chat check on a fake socket and a fake clock. */
export const startFakeChatCheck = <Result>(
  run: (listeners: ChatListeners, deps: ChatCheckDeps) => Promise<Result>,
) => {
  const urls: string[] = [];
  const sent: string[] = [];
  const messages: ChatMessage[] = [];
  const timers = new Set<{ at: number; run: () => void }>();
  const controller = new AbortController();
  let handlers: Handlers | null = null;
  let closed = 0;
  let ended = 0;
  let now = 0;

  const result = run(
    {
      signal: controller.signal,
      onMessage: (message) => messages.push(message),
      onEnd: () => {
        ended += 1;
      },
    },
    {
      connect: (url, socketHandlers) => {
        urls.push(url);
        handlers = socketHandlers;
        return {
          send: (line) => sent.push(line),
          // A browser socket reports its own close too.
          close: () => {
            closed += 1;
            socketHandlers.onClose();
          },
        };
      },
      delay: (run, ms) => {
        const timer = { at: now + ms, run };
        timers.add(timer);
        return () => timers.delete(timer);
      },
    },
  );

  return {
    result,
    urls,
    sent,
    messages,
    open: () => handlers?.onOpen(),
    receive: (data: string) => handlers?.onData(data),
    drop: () => handlers?.onClose(),
    abort: () => controller.abort(),
    tick: (ms: number) => {
      now += ms;
      for (const timer of timers) {
        if (timer.at > now) continue;
        timers.delete(timer);
        timer.run();
      }
    },
    closed: () => closed,
    ended: () => ended,
  };
};

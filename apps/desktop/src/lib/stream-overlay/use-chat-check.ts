import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { ChatListeners, ChatMessage } from "./chat-check";

const SHOWN_MESSAGES = 3;

/** Tests one chat at a time; another target, or none, cancels the test. */
export const useChatCheck = <Target, Result extends string>(
  target: Target | null,
  start: (target: Target, listeners: ChatListeners) => Promise<Result>,
) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listening, setListening] = useState(false);
  const running = useRef<AbortController | null>(null);

  const check = useMutation({
    mutationFn: (tested: Target) => {
      running.current?.abort();
      const controller = new AbortController();
      running.current = controller;
      setMessages([]);
      return start(tested, {
        signal: controller.signal,
        onMessage: (message) =>
          setMessages((seen) => [...seen, message].slice(-SHOWN_MESSAGES)),
        onEnd: () => setListening(false),
      });
    },
    onSuccess: (result) => setListening(result === "ok"),
  });

  const { reset } = check;
  useEffect(
    () => () => {
      running.current?.abort();
      reset();
      setMessages([]);
      setListening(false);
    },
    [target, reset],
  );

  return { check, messages, listening };
};

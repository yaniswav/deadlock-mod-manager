import { useTranslation } from "react-i18next";
import type { ChatMessage } from "@/lib/stream-overlay/chat-check";
import type { TwitchChatCheckResult } from "@/lib/stream-overlay/twitch-chat-check";
import { StreamChatMessages } from "./stream-chat-messages";

type StreamTwitchTestResultProps = {
  channel: string;
  result: TwitchChatCheckResult;
  listening: boolean;
  messages: ChatMessage[];
};

export const StreamTwitchTestResult = ({
  channel,
  result,
  listening,
  messages,
}: StreamTwitchTestResultProps) => {
  const { t } = useTranslation();

  if (result === "notFound" || result === "unreachable") {
    return (
      <p className='text-signal-poor text-sm' role='status'>
        {result === "notFound"
          ? t("streamOverlay.twitch.testNotFound", { channel })
          : t("streamOverlay.twitch.testUnreachable")}
      </p>
    );
  }

  return (
    <div className='space-y-1 text-sm'>
      <p role='status'>
        {t("streamOverlay.twitch.testOk", { channel })}
        {listening && ` ${t("streamOverlay.twitch.testListening")}`}
      </p>
      <StreamChatMessages messages={messages} />
    </div>
  );
};

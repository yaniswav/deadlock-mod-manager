import { useTranslation } from "react-i18next";
import type { ChatMessage } from "@/lib/stream-overlay/chat-check";
import type { TikFinityCheckResult } from "@/lib/stream-overlay/tikfinity-chat-check";
import { StreamChatMessages } from "./stream-chat-messages";

type StreamTikTokTestResultProps = {
  port: number;
  result: TikFinityCheckResult;
  listening: boolean;
  messages: ChatMessage[];
};

export const StreamTikTokTestResult = ({
  port,
  result,
  listening,
  messages,
}: StreamTikTokTestResultProps) => {
  const { t } = useTranslation();

  if (result === "unreachable") {
    return (
      <p className='text-destructive text-sm' role='status'>
        {t("streamOverlay.tiktok.testNotRunning", { port })}
      </p>
    );
  }

  return (
    <div className='space-y-1 text-sm'>
      <p role='status'>
        {t("streamOverlay.tiktok.testOk")}
        {listening && ` ${t("streamOverlay.tiktok.testListening")}`}
      </p>
      <StreamChatMessages messages={messages} />
    </div>
  );
};

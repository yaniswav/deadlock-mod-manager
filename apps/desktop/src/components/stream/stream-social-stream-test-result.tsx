import { useTranslation } from "react-i18next";
import type { ChatMessage } from "@/lib/stream-overlay/chat-check";
import type { SocialStreamCheckResult } from "@/lib/stream-overlay/social-stream-chat-check";
import type { SocialStreamTarget } from "@/lib/stream-overlay/social-stream-settings";
import { StreamChatMessages } from "./stream-chat-messages";

const PREFIX = "streamOverlay.socialStream";

type StreamSocialStreamTestResultProps = {
  target: SocialStreamTarget;
  result: SocialStreamCheckResult;
  listening: boolean;
  messages: ChatMessage[];
};

export const StreamSocialStreamTestResult = ({
  target: { mode, port },
  result,
  listening,
  messages,
}: StreamSocialStreamTestResultProps) => {
  const { t } = useTranslation();
  const local = mode === "local";

  if (result === "unreachable") {
    return (
      <p className='text-destructive text-sm' role='status'>
        {local
          ? t(`${PREFIX}.testLocalUnreachable`, { port })
          : t(`${PREFIX}.testHostedUnreachable`)}
      </p>
    );
  }

  // An open relay proves nothing about Social Stream Ninja: only chat does.
  return (
    <div className='space-y-1 text-sm' role='status'>
      <p>
        {local
          ? t(`${PREFIX}.testLocalOk`, { port })
          : t(`${PREFIX}.testHostedOk`)}
        {listening && ` ${t(`${PREFIX}.testListening`)}`}
      </p>
      {messages.length === 0 ? (
        <p className='text-muted-foreground'>{t(`${PREFIX}.testNoChat`)}</p>
      ) : (
        <StreamChatMessages messages={messages} />
      )}
    </div>
  );
};

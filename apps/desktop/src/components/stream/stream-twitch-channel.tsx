import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "@/lib/stream-overlay/channel";
import { checkTwitchChat } from "@/lib/stream-overlay/twitch-chat-check";
import { useChatCheck } from "@/lib/stream-overlay/use-chat-check";
import { StreamSection } from "./stream-section";
import { StreamTwitchTestResult } from "./stream-twitch-test-result";

export const StreamTwitchChannel = () => {
  const { t } = useTranslation();
  const channel = usePersistedStore((state) => state.twitchChannel);
  const setChannel = usePersistedStore((state) => state.setTwitchChannel);
  const login = twitchChannelOf(channel);
  const invalid = channel.trim() !== "" && login === null;
  const { check, messages, listening } = useChatCheck(login, checkTwitchChat);

  return (
    <StreamSection
      description={t("streamOverlay.twitch.description")}
      title={t("streamOverlay.twitch.title")}>
      <Label className='sr-only' htmlFor='stream-overlay-twitch'>
        {t("streamOverlay.twitch.title")}
      </Label>
      <div className='flex gap-2'>
        <Input
          aria-describedby={invalid ? "stream-overlay-twitch-error" : undefined}
          aria-invalid={invalid}
          autoComplete='off'
          className='max-w-xs'
          id='stream-overlay-twitch'
          onChange={(event) => setChannel(event.target.value)}
          placeholder={t("streamOverlay.twitch.placeholder")}
          spellCheck={false}
          value={channel}
        />
        <Button
          disabled={login === null}
          isLoading={check.isPending}
          onClick={() => {
            if (login !== null) check.mutate(login);
          }}
          variant='outline'>
          {t("streamOverlay.twitch.test")}
        </Button>
      </div>
      {invalid && (
        <p
          className='text-destructive text-sm'
          id='stream-overlay-twitch-error'>
          {t("streamOverlay.twitch.invalid")}
        </p>
      )}
      {check.data && check.variables && (
        <StreamTwitchTestResult
          channel={check.variables}
          listening={listening}
          messages={messages}
          result={check.data}
        />
      )}
    </StreamSection>
  );
};

import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { twitchChannelOf } from "@/lib/stream-overlay/channel";
import { checkTwitchChat } from "@/lib/stream-overlay/twitch-chat-check";
import { useChatCheck } from "@/lib/stream-overlay/use-chat-check";
import { StreamTwitchTestResult } from "./stream-twitch-test-result";
import { StreamSetupPart } from "./stream-setup-part";

export const StreamTwitchChannel = () => {
  const { t } = useTranslation();
  const channel = usePersistedStore((state) => state.twitchChannel);
  const setChannel = usePersistedStore((state) => state.setTwitchChannel);
  // The channel saves on blur or Enter: each saved value switches the overlay chat.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? channel;
  const invalid = value.trim() !== "" && twitchChannelOf(value) === null;
  // The typed one: Test must not wait for the field to save.
  const login = twitchChannelOf(value);
  const { check, messages, listening } = useChatCheck(login, checkTwitchChat);

  const save = () => {
    if (draft === null || invalid) return;
    setChannel(draft);
    setDraft(null);
    if (login !== null) check.mutate(login);
  };

  return (
    <StreamSetupPart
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
          onBlur={save}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
          }}
          placeholder={t("streamOverlay.twitch.placeholder")}
          spellCheck={false}
          value={value}
        />
        <span
          title={
            login === null ? t("streamOverlay.twitch.testNeeds") : undefined
          }>
          <Button
            disabled={login === null}
            isLoading={check.isPending}
            onClick={() => {
              if (login !== null) check.mutate(login);
            }}
            variant='outline'>
            {t("streamOverlay.twitch.test")}
          </Button>
        </span>
      </div>
      {invalid && (
        <p
          className='text-signal-poor text-sm'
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
    </StreamSetupPart>
  );
};

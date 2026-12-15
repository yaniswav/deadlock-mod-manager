import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { SOCIAL_STREAM_PORT } from "@/lib/stream-overlay/social-stream-settings";

export const StreamSocialStreamPort = ({ disabled }: { disabled: boolean }) => {
  const { t } = useTranslation();
  const port = usePersistedStore((state) => state.streamSocialStream.port);
  const setSocialStream = usePersistedStore(
    (state) => state.setStreamSocialStream,
  );
  // The port saves on blur: clamping each keystroke would turn "3" into 1024.
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    if (draft !== null && draft.trim() !== "") {
      setSocialStream({ port: Number(draft) });
    }
    setDraft(null);
  };

  return (
    <div className='space-y-1.5'>
      <Label
        className='text-muted-foreground text-xs'
        htmlFor='stream-overlay-social-stream-port'>
        {t("streamOverlay.socialStream.port")}
      </Label>
      <Input
        className='w-28'
        disabled={disabled}
        id='stream-overlay-social-stream-port'
        max={SOCIAL_STREAM_PORT.max}
        min={SOCIAL_STREAM_PORT.min}
        onBlur={save}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") save();
        }}
        type='number'
        value={draft ?? port}
      />
    </div>
  );
};

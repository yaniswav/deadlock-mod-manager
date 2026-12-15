import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { socialStreamSessionOf } from "@/lib/stream-overlay/social-stream-settings";

const ID = "stream-overlay-social-stream-session";

/** The session ID, hidden like a password: anyone who has it can read and post this chat. */
export const StreamSocialStreamSession = ({
  disabled,
}: {
  disabled: boolean;
}) => {
  const { t } = useTranslation();
  const session = usePersistedStore(
    (state) => state.streamSocialStream.session,
  );
  const setSocialStream = usePersistedStore(
    (state) => state.setStreamSocialStream,
  );
  // The session saves on blur or Enter: each saved value rejoins the relay.
  const [draft, setDraft] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const invalid =
    draft !== null &&
    draft.trim() !== "" &&
    socialStreamSessionOf(draft) === null;

  const save = () => {
    if (draft === null || invalid) return;
    setSocialStream({ session: draft });
    setDraft(null);
  };

  return (
    <div className='space-y-1.5'>
      <Label className='text-muted-foreground text-xs' htmlFor={ID}>
        {t("streamOverlay.socialStream.session")}
      </Label>
      <div className='relative w-56'>
        <Input
          aria-describedby={invalid ? `${ID}-error` : undefined}
          aria-invalid={invalid}
          autoComplete='off'
          className='pr-10'
          disabled={disabled}
          id={ID}
          onBlur={save}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
          }}
          spellCheck={false}
          type={shown ? "text" : "password"}
          value={draft ?? session}
        />
        <button
          aria-label={
            shown
              ? t("streamOverlay.socialStream.hideSession")
              : t("streamOverlay.socialStream.showSession")
          }
          className='absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none'
          disabled={disabled}
          onClick={() => setShown((visible) => !visible)}
          type='button'>
          {shown ? (
            <EyeSlashIcon className='h-4 w-4' />
          ) : (
            <EyeIcon className='h-4 w-4' />
          )}
        </button>
      </div>
      {invalid && (
        <p className='text-destructive text-xs' id={`${ID}-error`}>
          {t("streamOverlay.socialStream.sessionInvalid")}
        </p>
      )}
    </div>
  );
};

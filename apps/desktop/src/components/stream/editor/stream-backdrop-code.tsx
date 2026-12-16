import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { ClipboardTextIcon, CopyIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import { usePersistedStore } from "@/lib/store";
import {
  decodeBackdropCode,
  encodeBackdropCode,
} from "@/lib/stream-overlay/backdrop-code";

const logger = createLogger("stream-overlay");

/** Copy the background as a code, or paste one a streamer shared. */
export const StreamBackdropCode = () => {
  const { t } = useTranslation();
  const backdrop = usePersistedStore((state) => state.streamOverlayBackdrop);
  const setBackdrop = usePersistedStore(
    (state) => state.setStreamOverlayBackdrop,
  );
  const [code, setCode] = useState("");
  const copy = useMutation({
    mutationFn: () => writeText(encodeBackdropCode(backdrop)),
    onSuccess: () => toast.success(t("streamOverlay.backdrop.codeCopied")),
    onError: (error) => {
      logger.withError(error).warn("Could not copy the background code");
      toast.error(t("streamOverlay.backdrop.copyFailed"));
    },
    meta: { skipGlobalErrorHandler: true },
  });

  // The app may only write the clipboard, so a code is pasted into the field.
  const paste = (event: FormEvent) => {
    event.preventDefault();
    const pasted = decodeBackdropCode(code);
    if (!pasted) {
      toast.error(t("streamOverlay.backdrop.codeInvalid"));
      return;
    }
    setBackdrop(pasted);
    setCode("");
    toast.success(t("streamOverlay.backdrop.codeApplied"));
  };

  return (
    <div className='space-y-2'>
      <p className='font-medium text-sm'>{t("streamOverlay.backdrop.share")}</p>
      <form className='flex flex-wrap gap-2' onSubmit={paste}>
        <Button
          disabled={copy.isPending}
          icon={<CopyIcon />}
          onClick={() => copy.mutate()}
          size='sm'
          type='button'
          variant='outline'>
          {t("streamOverlay.backdrop.copyCode")}
        </Button>
        <Input
          aria-label={t("streamOverlay.backdrop.pastePlaceholder")}
          className='h-8 min-w-0 flex-1 font-mono text-xs'
          onChange={(event) => setCode(event.target.value)}
          placeholder={t("streamOverlay.backdrop.pastePlaceholder")}
          spellCheck={false}
          value={code}
        />
        <Button
          disabled={code.trim() === ""}
          icon={<ClipboardTextIcon />}
          size='sm'
          type='submit'
          variant='outline'>
          {t("streamOverlay.backdrop.pasteCode")}
        </Button>
      </form>
    </div>
  );
};

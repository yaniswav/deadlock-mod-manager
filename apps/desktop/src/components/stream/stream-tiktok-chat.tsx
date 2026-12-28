import { Button } from "@deadlock-mods/ui/components/button";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { USER_PORT } from "@/lib/stream-overlay/constants";
import { checkTikFinity } from "@/lib/stream-overlay/tikfinity-chat-check";
import { useChatCheck } from "@/lib/stream-overlay/use-chat-check";
import { StreamTikTokTestResult } from "./stream-tiktok-test-result";
import { StreamSetupPart } from "./stream-setup-part";

type StreamTikTokChatProps = {
  /** TikFinity's state, shown while TikTok chat is on. */
  children: ReactNode;
};

export const StreamTikTokChat = ({ children }: StreamTikTokChatProps) => {
  const { t } = useTranslation();
  const { enabled, port } = usePersistedStore((state) => state.streamTikTok);
  const setTikTok = usePersistedStore((state) => state.setStreamTikTok);
  // The port saves on blur: clamping each keystroke would turn "2" into 1024.
  const [draft, setDraft] = useState<string | null>(null);
  const { check, messages, listening } = useChatCheck(
    enabled ? port : null,
    checkTikFinity,
  );

  const savePort = () => {
    if (draft !== null && draft.trim() !== "")
      setTikTok({ port: Number(draft) });
    setDraft(null);
  };

  return (
    <StreamSetupPart
      description={t("streamOverlay.tiktok.description")}
      details={[t("streamOverlay.tiktok.setup")]}
      title={t("streamOverlay.tiktok.title")}>
      <SettingToggleRow
        checked={enabled}
        compact
        id='stream-overlay-tiktok'
        onCheckedChange={(on) => setTikTok({ enabled: on })}
        title={t("streamOverlay.tiktok.toggle")}
      />
      {enabled && (
        <>
          {children}
          <div className='flex items-end gap-2'>
            <div className='space-y-1.5'>
              <Label
                className='text-muted-foreground text-xs'
                htmlFor='stream-overlay-tiktok-port'>
                {t("streamOverlay.tiktok.port")}
              </Label>
              <Input
                className='w-28'
                id='stream-overlay-tiktok-port'
                max={USER_PORT.max}
                min={USER_PORT.min}
                onBlur={savePort}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") savePort();
                }}
                type='number'
                value={draft ?? port}
              />
            </div>
            <Button
              isLoading={check.isPending}
              onClick={() => check.mutate(port)}
              variant='outline'>
              {t("streamOverlay.tiktok.test")}
            </Button>
          </div>
          {check.data && check.variables !== undefined && (
            <StreamTikTokTestResult
              listening={listening}
              messages={messages}
              port={check.variables}
              result={check.data}
            />
          )}
        </>
      )}
    </StreamSetupPart>
  );
};

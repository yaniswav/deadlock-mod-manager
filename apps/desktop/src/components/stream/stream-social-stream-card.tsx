import { Button } from "@deadlock-mods/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@deadlock-mods/ui/components/toggle-group";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import { checkSocialStream } from "@/lib/stream-overlay/social-stream-chat-check";
import { socialStreamTargetOf } from "@/lib/stream-overlay/social-stream-settings";
import { useChatCheck } from "@/lib/stream-overlay/use-chat-check";
import { StreamDetails } from "./stream-details";
import { StreamSocialStreamPort } from "./stream-social-stream-port";
import { StreamSocialStreamSession } from "./stream-social-stream-session";
import { StreamSocialStreamTestResult } from "./stream-social-stream-test-result";
import { StreamSetupPart } from "./stream-setup-part";

const PREFIX = "streamOverlay.socialStream";

export const StreamSocialStreamCard = () => {
  const { t } = useTranslation();
  const settings = usePersistedStore((state) => state.streamSocialStream);
  const setSocialStream = usePersistedStore(
    (state) => state.setStreamSocialStream,
  );
  // A new object would cancel the running test on every render.
  const target = useMemo(() => socialStreamTargetOf(settings), [settings]);
  const { check, messages, listening } = useChatCheck(
    target,
    checkSocialStream,
  );
  const { enabled, mode } = settings;

  return (
    <StreamSetupPart
      description={t(`${PREFIX}.description`)}
      title={t(`${PREFIX}.title`)}>
      <SettingToggleRow
        checked={enabled}
        compact
        id='stream-overlay-social-stream'
        onCheckedChange={(on) => setSocialStream({ enabled: on })}
        title={t(`${PREFIX}.toggle`)}
      />
      {enabled && (
        <>
          <ToggleGroup
            aria-label={t(`${PREFIX}.mode`)}
            className='justify-start'
            onValueChange={(value) => {
              if (value === "hosted" || value === "local") {
                setSocialStream({ mode: value });
              }
            }}
            type='single'
            value={mode}
            variant='outline'>
            <ToggleGroupItem value='hosted'>
              {t(`${PREFIX}.modeHosted`)}
            </ToggleGroupItem>
            <ToggleGroupItem value='local'>
              {t(`${PREFIX}.modeLocal`)}
            </ToggleGroupItem>
          </ToggleGroup>
          {mode === "hosted" && (
            <p className='text-muted-foreground text-sm'>
              {t(`${PREFIX}.hostedNote`)}
            </p>
          )}
          <div className='flex flex-wrap items-end gap-2'>
            <StreamSocialStreamSession />
            {mode === "local" && <StreamSocialStreamPort />}
            <Button
              disabled={target === null}
              isLoading={check.isPending}
              onClick={() => {
                if (target !== null) check.mutate(target);
              }}
              variant='outline'>
              {t(`${PREFIX}.test`)}
            </Button>
          </div>
          <p className='text-muted-foreground text-sm'>
            {t(`${PREFIX}.apiSettingRequired`)}
          </p>
          <StreamDetails
            lines={[
              t(`${PREFIX}.sessionHelp`),
              ...(mode === "local" ? [t(`${PREFIX}.localNote`)] : []),
              t(`${PREFIX}.apiSetting`),
              t(`${PREFIX}.otherOverlaysNote`),
              t(`${PREFIX}.directNote`),
            ]}
          />
          {check.data && check.variables !== undefined && (
            <StreamSocialStreamTestResult
              listening={listening}
              messages={messages}
              result={check.data}
              target={check.variables}
            />
          )}
        </>
      )}
    </StreamSetupPart>
  );
};

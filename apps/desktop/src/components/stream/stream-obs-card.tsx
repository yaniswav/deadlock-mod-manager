import { Button } from "@deadlock-mods/ui/components/button";
import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  useConnectObs,
  useObsConnection,
  useObsSceneBusy,
} from "@/lib/stream-overlay/use-obs-connection";
import { StreamObsSceneActions } from "./stream-obs-scene-actions";
import { StreamObsStatus } from "./stream-obs-status";
import { StreamObsVoteSize } from "./stream-obs-vote-size";
import { StreamSetupPart } from "./stream-setup-part";

const PORT = { min: 1, max: 65_535 };

export const StreamObsCard = () => {
  const { t } = useTranslation();
  const port = useObsConnection((state) => state.port);
  const password = useObsConnection((state) => state.password);
  const status = useObsConnection((state) => state.status);
  const connect = useConnectObs();
  const sceneBusy = useObsSceneBusy();
  const saved = usePersistedStore((state) => state.streamObsSaved);
  const setSaved = usePersistedStore((state) => state.setStreamObsSaved);
  // The port saves on blur or connect, so a half-typed number never sticks.
  const [draft, setDraft] = useState<string | null>(null);

  const savePort = () => {
    const value = Number(draft);
    if (Number.isInteger(value) && value >= PORT.min && value <= PORT.max)
      useObsConnection.setState({ port: value });
    setDraft(null);
  };

  return (
    <StreamSetupPart>
      {status !== "connected" && (
        <ol className='list-decimal space-y-1 pl-5 text-sm'>
          <li>{t("streamOverlay.obs.guide.open")}</li>
          <li>{t("streamOverlay.obs.guide.enable")}</li>
          <li>{t("streamOverlay.obs.guide.password")}</li>
        </ol>
      )}
      <form
        className='flex flex-wrap items-end gap-2'
        onSubmit={(event) => {
          event.preventDefault();
          // One click, one attempt; a newer attempt still supersedes an auto-connect.
          if (connect.isPending || sceneBusy) return;
          savePort();
          connect.mutate();
        }}>
        <div className='space-y-1.5'>
          <Label
            className='text-muted-foreground text-xs'
            htmlFor='stream-obs-password'>
            {t("streamOverlay.obs.password")}
          </Label>
          <Input
            autoComplete='off'
            className='w-56'
            id='stream-obs-password'
            onChange={(event) =>
              useObsConnection.setState({ password: event.target.value })
            }
            spellCheck={false}
            type='password'
            value={password}
          />
        </div>
        <div className='space-y-1.5'>
          <Label
            className='text-muted-foreground text-xs'
            htmlFor='stream-obs-port'>
            {t("streamOverlay.obs.port")}
          </Label>
          <Input
            className='w-28'
            id='stream-obs-port'
            max={PORT.max}
            min={PORT.min}
            onBlur={savePort}
            onChange={(event) => setDraft(event.target.value)}
            type='number'
            value={draft ?? port}
          />
        </div>
        <Button
          disabled={sceneBusy}
          isLoading={connect.isPending}
          type='submit'
          variant={status === "connected" ? "outline" : "default"}>
          {status === "connected"
            ? t("streamOverlay.obs.reconnect")
            : t("streamOverlay.obs.connect")}
        </Button>
      </form>
      <div className='flex items-start gap-2'>
        <Checkbox
          checked={saved !== null}
          className='mt-0.5'
          id='stream-obs-remember'
          onCheckedChange={(checked) =>
            setSaved(checked === true ? { port, password } : null)
          }
        />
        <div className='space-y-0.5'>
          <Label htmlFor='stream-obs-remember'>
            {t("streamOverlay.obs.remember")}
          </Label>
          <p className='text-muted-foreground text-xs'>
            {t("streamOverlay.obs.rememberHint")}
          </p>
        </div>
      </div>
      <StreamObsStatus port={port} status={status} />
      {status !== "connected" && (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.obs.setUpHint")}
        </p>
      )}
      <StreamObsSceneActions connected={status === "connected"} />
      {status === "connected" && <StreamObsVoteSize />}
    </StreamSetupPart>
  );
};

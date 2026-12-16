import { Button } from "@deadlock-mods/ui/components/button";
import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  useConnectObs,
  useObsConnection,
} from "@/lib/stream-overlay/use-obs-connection";
import { StreamObsSceneActions } from "./stream-obs-scene-actions";
import { StreamObsStatus } from "./stream-obs-status";
import { StreamSection } from "./stream-section";

const PORT = { min: 1, max: 65_535 };

export const StreamObsCard = () => {
  const { t } = useTranslation();
  const port = useObsConnection((state) => state.port);
  const password = useObsConnection((state) => state.password);
  const status = useObsConnection((state) => state.status);
  const connect = useConnectObs();
  const { mutate } = connect;
  const saved = usePersistedStore((state) => state.streamObsSaved);
  const setSaved = usePersistedStore((state) => state.setStreamObsSaved);
  // The port saves on blur or connect, so a half-typed number never sticks.
  const [draft, setDraft] = useState<string | null>(null);

  // Connects once with what was remembered; the status check also stops a second run.
  useEffect(() => {
    const remembered = usePersistedStore.getState().streamObsSaved;
    if (!remembered || useObsConnection.getState().status !== "idle") return;
    useObsConnection.setState({ ...remembered, status: "connecting" });
    mutate();
  }, [mutate]);

  const savePort = () => {
    const value = Number(draft);
    if (Number.isInteger(value) && value >= PORT.min && value <= PORT.max)
      useObsConnection.setState({ port: value });
    setDraft(null);
  };

  return (
    <StreamSection
      description={t("streamOverlay.obs.description")}
      title={t("streamOverlay.obs.title")}>
      <form
        className='flex flex-wrap items-end gap-2'
        onSubmit={(event) => {
          event.preventDefault();
          // A second attempt would orphan the first one's socket.
          if (connect.isPending) return;
          savePort();
          connect.mutate();
        }}>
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
        <Button isLoading={connect.isPending} type='submit' variant='outline'>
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
      {status === "connected" && <StreamObsSceneActions />}
    </StreamSection>
  );
};

import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import type { OverlayScenePhase } from "@/lib/stream-overlay/types";
import { StreamWarningLine } from "./stream-warning-line";

// A select item can't be empty, and any plain word could be a scene's name.
const NAMED = "scene:";
const STAY = "stay";

type StreamSceneFieldProps = {
  phase: OverlayScenePhase;
  disabled: boolean;
  /** OBS's scenes, undefined while DMM is not connected: the name is typed then. */
  obsScenes: readonly string[] | undefined;
};

export const StreamSceneField = ({
  phase,
  disabled,
  obsScenes,
}: StreamSceneFieldProps) => {
  const { t } = useTranslation();
  const name = usePersistedStore((state) => state.streamOverlayScenes[phase]);
  const setScene = usePersistedStore((state) => state.setStreamOverlayScene);
  const id = `stream-overlay-scene-${phase}`;
  const missing =
    obsScenes !== undefined && name !== "" && !obsScenes.includes(name);

  return (
    <div className='space-y-1.5'>
      <Label htmlFor={id}>{t(`streamOverlay.scenes.${phase}`)}</Label>
      {obsScenes ? (
        <Select
          disabled={disabled}
          onValueChange={(value) =>
            setScene(phase, value === STAY ? "" : value.slice(NAMED.length))
          }
          value={name === "" ? STAY : `${NAMED}${name}`}>
          <SelectTrigger className='normal-case' id={id}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={STAY}>
              {t("streamOverlay.scenes.stay")}
            </SelectItem>
            {(missing ? [name, ...obsScenes] : obsScenes).map((scene) => (
              <SelectItem key={scene} value={`${NAMED}${scene}`}>
                {scene}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          autoComplete='off'
          disabled={disabled}
          id={id}
          maxLength={128}
          onChange={(event) => setScene(phase, event.target.value)}
          spellCheck={false}
          value={name}
        />
      )}
      {missing && !disabled && (
        <StreamWarningLine text={t("streamOverlay.scenes.missing")} />
      )}
    </div>
  );
};

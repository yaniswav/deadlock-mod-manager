import { Button } from "@deadlock-mods/ui/components/button";
import {
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ImagesIcon,
} from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { measureTurnPoint, resolveTurn, TURN_MS } from "@/lib/ritual/page-turn";
import {
  PAGE_MS,
  type RitualHeroLook,
  type RitualStory,
  turnPage,
} from "@/lib/ritual/story";
import type { RitualFormat } from "@/lib/ritual/story-export";
import { usePersistedStore } from "@/lib/store";
import { RitualWarmup } from "./hero-stage";
import { RitualExportPages } from "./ritual-export-pages";
import { RitualFilmOverlay } from "./ritual-film-overlay";
import { RitualFormatContext, RitualHeroLookContext } from "./ritual-motion";
import { RITUAL_TONES } from "./ritual-page";
import { RitualPreload } from "./ritual-preload";
import { RitualRecordIntro } from "./ritual-record-intro";
import { RitualSaveSettings } from "./ritual-save-settings";
import { modelHeroes, storyPages } from "./ritual-story-pages";
import { RitualTurningStage, type Turning } from "./ritual-turning-stage";
import { RitualVideoMenu } from "./ritual-video-menu";
import { useFitZoom } from "./use-fit-zoom";
import { useRitualSaves } from "./use-ritual-saves";

/** Black before the first page, so the user's recorder doesn't catch the click on Start. */
const RECORD_LEAD_MS = 1000;

/** The Ritual as a story: one page at a time, turned by click, arrow keys or on its own. */
export const RitualStoryPlayer = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const [format, setFormat] = useState<RitualFormat>("wide");
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const [chosenLook, setHeroLook] = useState<RitualHeroLook>("portrait");
  const heroLook = enabled3d ? chosenLook : "portrait";
  /** Playing full screen for the user's own screen recorder, from its instructions to its end. */
  const [recording, setRecording] = useState<
    "intro" | "lead" | "playing" | null
  >(null);
  // Read after an await, where the render's own value would be stale.
  const recordingNow = useRef(recording);
  recordingNow.current = recording;
  const stageFormat = recording ? format : "wide";
  const zoom = useFitZoom(stageFormat, recording !== null);
  const pages = useMemo(() => storyPages(story), [story]);
  const warmHeroes = useMemo(() => modelHeroes(story), [story]);
  const [index, setIndex] = useState(0);
  const [turning, setTurning] = useState<Turning | null>(null);
  const pageNodes = useRef(new Map<number, HTMLDivElement>());
  const [hovered, setHovered] = useState(false);
  const saves = useRitualSaves({
    story,
    pages,
    heroes: warmHeroes,
    format,
    heroLook,
  });
  const page = pages[index];
  const last = index === pages.length - 1;

  const turn = (step: number) => {
    const next = turnPage(index, pages.length, step);
    if (next === index) return;
    setTurning(reducedMotion ? null : { from: index, turn: null });
    setIndex(next);
  };

  // Measured once both pages are laid out, before the turn is painted.
  useLayoutEffect(() => {
    if (!turning || turning.turn) return;
    const from = pages[turning.from];
    if (!from || !page) return;
    setTurning({
      from: turning.from,
      turn: resolveTurn({
        fromId: from.id,
        toId: page.id,
        format: stageFormat,
        wash: RITUAL_TONES[page.tone],
        fromAnchor: measureTurnPoint(
          pageNodes.current.get(turning.from) ?? null,
          "anchor",
        ),
        to: pageNodes.current.get(index) ?? null,
      }),
    });
  }, [turning, index]);
  useEffect(() => {
    if (!turning?.turn) return;
    const timer = window.setTimeout(() => setTurning(null), TURN_MS + 50);
    return () => window.clearTimeout(timer);
  }, [turning]);

  const paused = recording
    ? recording !== "playing" || last
    : hovered ||
      reducedMotion ||
      last ||
      saves.exporting !== null ||
      saves.filming !== null;
  // `index` re-arms the timer on every page turn.
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => turn(1), PAGE_MS);
    return () => window.clearTimeout(timer);
  }, [paused, index, pages.length]);

  useEffect(() => {
    if (recording === "lead") {
      const timer = window.setTimeout(
        () => setRecording("playing"),
        RECORD_LEAD_MS,
      );
      return () => window.clearTimeout(timer);
    }
    if (recording === "playing" && last) {
      const timer = window.setTimeout(() => setRecording(null), PAGE_MS);
      return () => window.clearTimeout(timer);
    }
  }, [recording, last]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (recording) setRecording(null);
        saves.stopFilming();
      }
      // Pages turn on screen only, never under a save or the record intro.
      if (saves.busy || recording === "intro" || recording === "lead") return;
      if (event.key === "ArrowRight") turn(1);
      if (event.key === "ArrowLeft") turn(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!page) return null;

  const stage = (
    <RitualFormatContext.Provider value={stageFormat}>
      <RitualHeroLookContext.Provider value={recording ? heroLook : null}>
        <RitualTurningStage
          index={index}
          onHoverChange={setHovered}
          onTurn={turn}
          pageNodes={pageNodes}
          pages={pages}
          recording={recording !== null}
          turning={turning}
          zoom={zoom}
        />
      </RitualHeroLookContext.Provider>
    </RitualFormatContext.Provider>
  );

  return (
    <div className='flex flex-col items-center gap-4'>
      <RitualWarmup heroes={warmHeroes} look={heroLook} story={story} />
      <RitualPreload story={story} />
      {recording
        ? createPortal(
            <div className='fixed inset-0 z-[1000] flex cursor-none items-center justify-center bg-[oklch(0.08_0.01_60)]'>
              {recording === "intro" ? (
                <div className='cursor-auto'>
                  <RitualRecordIntro
                    onCancel={() => setRecording(null)}
                    onStart={async () => {
                      // A still that lands mid-recording would pop in on camera.
                      await saves.prepareRenders();
                      if (recordingNow.current !== "intro") return;
                      setHovered(false);
                      setTurning(null);
                      setIndex(0);
                      setRecording("lead");
                    }}
                  />
                </div>
              ) : (
                recording === "playing" && stage
              )}
            </div>,
            document.body,
          )
        : stage}

      <div className='flex items-center gap-2'>
        <Button
          aria-label={t("ritual.story.previous")}
          disabled={index === 0}
          onClick={() => turn(-1)}
          size='icon'
          variant='ghost'>
          <CaretLeftIcon />
        </Button>
        <span className='w-14 text-center text-muted-foreground text-xs tabular-nums'>
          {index + 1} / {pages.length}
        </span>
        <Button
          aria-label={t("ritual.story.next")}
          disabled={last}
          onClick={() => turn(1)}
          size='icon'
          variant='ghost'>
          <CaretRightIcon />
        </Button>
        <span className='mx-2 h-5 w-px bg-border' />
        <Button
          disabled={saves.busy}
          onClick={() => saves.savePage.mutate(index)}
          size='sm'
          variant='outline'>
          <CameraIcon />
          {t("ritual.story.savePage")}
        </Button>
        <Button
          disabled={saves.busy}
          onClick={() => saves.saveAll.mutate()}
          size='sm'
          variant='outline'>
          <ImagesIcon />
          {t("ritual.story.saveAll")}
        </Button>
        <RitualVideoMenu
          disabled={saves.busy}
          label={saves.saveVideo.isPending ? saves.filmingLabel : undefined}
          onFilm={(kind) => saves.saveVideo.mutate(kind)}
          onRecord={() => setRecording("intro")}
        />
        {saves.saveVideo.isPending && (
          <Button onClick={saves.stopFilming} size='sm' variant='ghost'>
            {t("ritual.story.cancel")}
          </Button>
        )}
      </div>

      <RitualSaveSettings
        disabled={saves.busy}
        enabled3d={enabled3d}
        format={format}
        heroLook={heroLook}
        onFormatChange={setFormat}
        onHeroLookChange={setHeroLook}
      />

      {saves.filming && (
        <RitualFilmOverlay
          filmNode={saves.filmNode}
          filming={saves.filming}
          format={format}
          heroLook={heroLook}
          label={saves.filmingLabel}
          onCancel={saves.stopFilming}
          pages={pages}
        />
      )}
      {saves.exporting && (
        <RitualExportPages
          exportNodes={saves.exportNodes}
          format={format}
          heroLook={heroLook}
          indices={saves.exporting}
          pages={pages}
        />
      )}
    </div>
  );
};

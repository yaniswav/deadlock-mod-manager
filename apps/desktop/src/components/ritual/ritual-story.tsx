import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import {
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ImagesIcon,
} from "@phosphor-icons/react";
import { type Query, useMutation, useQueryClient } from "@tanstack/react-query";
import { join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useActiveProfileFolder } from "@/hooks/use-mod-health";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import {
  measureTurnPoint,
  type PageTurn,
  resolveTurn,
  TURN_MS,
  type TurnPoint,
} from "@/lib/ritual/page-turn";
import {
  PAGE_MS,
  type RitualHeroLook,
  type RitualStory,
  turnPage,
} from "@/lib/ritual/story";
import {
  canvasToPng,
  PAGE_SIZE,
  type RitualFormat,
  renderPage,
} from "@/lib/ritual/story-export";
import { createFilmClock, type FilmClock } from "@/lib/ritual/ritual-clock";
import {
  type FilmReel,
  filmPage,
  filmStill,
  prepareFilm,
} from "@/lib/ritual/story-film";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RitualChoice } from "./ritual-choice";
import {
  RitualClockContext,
  RitualFormatContext,
  RitualHeroLookContext,
  RitualStatic,
} from "./ritual-motion";
import { RITUAL_TONES, RitualPage } from "./ritual-page";
import { RitualPreload } from "./ritual-preload";
import { RitualRecordIntro } from "./ritual-record-intro";
import { type RitualVideoKind, RitualVideoMenu } from "./ritual-video-menu";
import { prepareHeroRenders, RitualWarmup } from "./hero-stage";
import { modelHeroes, type StoryPage, storyPages } from "./ritual-story-pages";

const pickSavePath = (name: string, extension: string) =>
  save({
    defaultPath: `${name}.${extension}`,
    filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
  });

const writeBlob = async (path: string, blob: Blob) =>
  writeFile(path, new Uint8Array(await blob.arrayBuffer()));

const saveBlob = async (blob: Blob, name: string, extension: string) => {
  const path = await pickSavePath(name, extension);
  if (!path) return false;
  await writeBlob(path, blob);
  return true;
};

// Room the sidebar, the controls and the page's padding take from the window.
const CHROME_WIDTH = 340;
const CHROME_HEIGHT = 300;
const MAX_ZOOM = 1.6;
const EXPORT_DATA_WAIT_MS = 10_000;

/** How much the page is enlarged to fill the window, or all of it when `bare`. */
const useFitZoom = (format: RitualFormat, bare: boolean) => {
  const fit = () =>
    bare
      ? Math.min(
          window.innerWidth / PAGE_SIZE[format].width,
          window.innerHeight / PAGE_SIZE[format].height,
        )
      : Math.min(
          MAX_ZOOM,
          (window.innerWidth - CHROME_WIDTH) / PAGE_SIZE[format].width,
          (window.innerHeight - CHROME_HEIGHT) / PAGE_SIZE[format].height,
        );
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    setZoom(fit());
    const onResize = () => setZoom(fit());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [format, bare]);
  return zoom;
};
/** Black before the first page, so the user's recorder doesn't catch the click on Start. */
const RECORD_LEAD_MS = 1000;

const FORMATS: RitualFormat[] = ["wide", "tall"];
const HERO_LOOKS: RitualHeroLook[] = ["portrait", "worn", "default"];

type TurnStyle = CSSProperties & Record<"--ox" | "--oy" | "--wash", string>;
type TurnState = PageTurn["kind"] | "pending";

/** The page turned away from: it sinks back, is parted by curtains, or lifts off like a leaf. */
const TURN_OUT = {
  pending: "",
  iris: "ritual-turn-sink",
  curtain: "",
  flip: "ritual-turn-leaf z-30",
} satisfies Record<TurnState, string>;
/** The page turned to, held hidden while the turn is measured. */
const TURN_IN = {
  pending: "opacity-0",
  iris: "z-20",
  curtain: "ritual-turn-reveal z-20",
  flip: "",
} satisfies Record<TurnState, string>;
const TURN_OPENING = {
  diamond: "ritual-turn-diamond",
  circle: "ritual-turn-circle",
} satisfies Record<PageTurn["opening"], string>;
const TURN_RIM = {
  diamond: "ritual-turn-diamond-rim",
  circle: "ritual-turn-circle-rim",
} satisfies Record<PageTurn["opening"], string>;
const CURTAINS = ["left-0", "right-0 ritual-turn-curtain-right"];

const isMatchDetailsQuery = ({ queryKey: [scope, key] }: Query) =>
  scope === "stats" && String(key).startsWith("match:");

const imagesLoaded = (node: HTMLElement) =>
  Promise.all(
    [...node.querySelectorAll("img")].map((image) =>
      image.decode().catch(() => undefined),
    ),
  );

/** The Ritual as a story: one page at a time, turned by click, arrow keys or on its own. */
export const RitualStoryPlayer = ({ story }: { story: RitualStory }) => {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const [format, setFormat] = useState<RitualFormat>("wide");
  const enabled3d = usePersistedStore((state) => state.foundry3dPreviewEnabled);
  const [chosenLook, setHeroLook] = useState<RitualHeroLook>("portrait");
  // The 3D looks decode a model, which is what turning 3D previews off avoids.
  const heroLook = enabled3d ? chosenLook : "portrait";
  const profileFolder = useActiveProfileFolder();
  /** Playing full screen for the user's own screen recorder, from its instructions to its end. */
  const [recording, setRecording] = useState<
    "intro" | "lead" | "playing" | null
  >(null);
  const stageFormat = recording ? format : "wide";
  const zoom = useFitZoom(stageFormat, recording !== null);
  const pages = useMemo(() => storyPages(story), [story]);
  const warmHeroes = useMemo(() => modelHeroes(story), [story]);
  const [index, setIndex] = useState(0);
  /** The page being turned away from, and how, once the incoming page is laid out. */
  const [turning, setTurning] = useState<{
    from: number;
    turn: PageTurn | null;
  } | null>(null);
  const pageNodes = useRef(new Map<number, HTMLDivElement>());
  const [hovered, setHovered] = useState(false);
  const [exporting, setExporting] = useState<number[] | null>(null);
  const exportNodes = useRef(new Map<number, HTMLDivElement>());
  const [filming, setFilming] = useState<{
    index: number;
    clock: FilmClock;
  } | null>(null);
  const filmNode = useRef<HTMLDivElement>(null);
  const [filmed, setFilmed] = useState<number | null>(null);
  const stopFilm = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();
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
      exporting !== null ||
      filming !== null;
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
      if (event.key === "Escape" && recording) setRecording(null);
      if (event.key === "ArrowRight") turn(1);
      if (event.key === "ArrowLeft") turn(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The match pages fetch their details on mount; picture them once those have
  // landed, or after a while with whatever they have, so a stuck request never hangs the export.
  const settleMounted = async () => {
    const nextFrame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    await nextFrame();
    const deadline = performance.now() + EXPORT_DATA_WAIT_MS;
    while (
      queryClient.isFetching({ predicate: isMatchDetailsQuery }) > 0 &&
      performance.now() < deadline
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 50));
    }
    await nextFrame();
  };

  const prepareRenders = () =>
    prepareHeroRenders(queryClient, story, warmHeroes, heroLook, profileFolder);

  /**
   * Lays the pages out off screen in their finished state and pictures them,
   * each with the turn into it from the page pictured before.
   */
  const picture = async (indices: number[]) => {
    await prepareRenders();
    flushSync(() => setExporting(indices));
    try {
      await settleMounted();
      const pictured: { canvas: HTMLCanvasElement; turn: PageTurn | null }[] =
        [];
      let previous: { id: string; anchor: TurnPoint | null } | null = null;
      for (const pageIndex of indices) {
        const node = exportNodes.current.get(pageIndex);
        const entry = pages[pageIndex];
        if (!node || !entry) continue;
        await imagesLoaded(node);
        pictured.push({
          canvas: await renderPage(node, format),
          turn:
            previous &&
            resolveTurn({
              fromId: previous.id,
              toId: entry.id,
              format,
              wash: RITUAL_TONES[entry.tone],
              fromAnchor: previous.anchor,
              to: node,
            }),
        });
        previous = { id: entry.id, anchor: measureTurnPoint(node, "anchor") };
      }
      return pictured;
    } finally {
      setExporting(null);
    }
  };

  const savePage = useMutation({
    mutationFn: async () => {
      const [pictured] = await picture([index]);
      const blob = pictured && (await canvasToPng(pictured.canvas));
      if (!blob) return false;
      return saveBlob(blob, `the-ritual-${page?.id ?? index}`, "png");
    },
    onSuccess: (saved) => saved && toast.success(t("ritual.story.savedPage")),
    onError: () => toast.error(t("ritual.story.saveFailed")),
    meta: { skipGlobalErrorHandler: true },
  });
  const saveAll = useMutation({
    mutationFn: async () => {
      const folder = await open({ directory: true });
      if (typeof folder !== "string") return 0;
      const pictured = await picture(pages.map((_, pageIndex) => pageIndex));
      let saved = 0;
      for (const [at, { canvas }] of pictured.entries()) {
        const blob = await canvasToPng(canvas);
        if (!blob) continue;
        const number = String(at + 1).padStart(2, "0");
        await writeFile(
          await join(folder, `the-ritual-${number}-${pages[at]?.id ?? at}.png`),
          new Uint8Array(await blob.arrayBuffer()),
        );
        saved++;
      }
      return saved;
    },
    onSuccess: (count) =>
      count > 0 && toast.success(t("ritual.story.savedAll", { count })),
    onError: () => toast.error(t("ritual.story.saveFailed")),
    meta: { skipGlobalErrorHandler: true },
  });
  /** Plays each page off screen on a stepped clock and films its entrance, frame by frame. */
  const film = async (reel: FilmReel, signal: AbortSignal) => {
    let previous: { id: string; anchor: TurnPoint | null } | null = null;
    await prepareRenders();
    try {
      for (const [at, entry] of pages.entries()) {
        const clock = createFilmClock();
        flushSync(() => setFilming({ index: at, clock }));
        const node = filmNode.current;
        if (!node) continue;
        const turn =
          previous &&
          resolveTurn({
            fromId: previous.id,
            toId: entry.id,
            format,
            wash: RITUAL_TONES[entry.tone],
            fromAnchor: previous.anchor,
            to: node,
          });
        await filmPage({
          reel,
          node,
          clock,
          format,
          signal,
          turn,
          settle: async () => {
            await settleMounted();
            await imagesLoaded(node);
          },
          onFrame: (progress) => setFilmed((at + progress) / pages.length),
        });
        previous = { id: entry.id, anchor: measureTurnPoint(node, "anchor") };
      }
    } finally {
      setFilming(null);
    }
  };
  /** Films every page as a finished still, turned into from the one before. */
  const filmStills = async (reel: FilmReel, signal: AbortSignal) => {
    const pictured = await picture(pages.map((_, pageIndex) => pageIndex));
    for (const [at, { canvas, turn }] of pictured.entries()) {
      await filmStill({
        reel,
        page: canvas,
        turn,
        signal,
        onFrame: (progress) => setFilmed((at + progress) / pictured.length),
      });
    }
  };
  const saveVideo = useMutation({
    mutationFn: async (kind: RitualVideoKind) => {
      const { extension, createReel } = await prepareFilm(format);
      if (!extension) throw new RuntimeError("Video recording is unsupported");
      // Asked first: filming takes minutes, and nothing should be lost to a dialog at the end.
      const path = await pickSavePath("the-ritual", extension);
      if (!path) return false;
      const controller = new AbortController();
      stopFilm.current = controller;
      const reel = createReel();
      try {
        await (kind === "quick" ? filmStills : film)(reel, controller.signal);
        setFilmed(null);
        await writeBlob(path, await reel.finish(controller.signal));
        return true;
      } finally {
        reel.close();
        stopFilm.current = null;
        setFilmed(null);
      }
    },
    onSuccess: (saved) => saved && toast.success(t("ritual.story.savedVideo")),
    onError: (error) =>
      error.name !== "AbortError" && toast.error(t("ritual.story.saveFailed")),
    meta: { skipGlobalErrorHandler: true },
  });
  const busy = savePage.isPending || saveAll.isPending || saveVideo.isPending;

  if (!page) return null;

  const pageRef = (at: number) => (node: HTMLDivElement | null) => {
    if (node) pageNodes.current.set(at, node);
  };
  const leaving =
    turning && turning.from !== index ? pages[turning.from] : undefined;
  const turnKind = turning?.turn?.kind ?? "pending";
  const turnOpening = turning?.turn?.opening ?? "diamond";
  const turnStyle: TurnStyle | undefined = turning?.turn
    ? {
        "--ox": `${turning.turn.origin.x * 100}%`,
        "--oy": `${turning.turn.origin.y * 100}%`,
        "--wash": turning.turn.wash,
      }
    : undefined;

  const renderStoryPage = (entry: StoryPage, at: number, active: boolean) => (
    <RitualPage
      art={entry.art?.(active)}
      fullBleed={entry.fullBleed}
      hero={entry.hero}
      count={pages.length}
      index={at}
      objective={entry.objective && t(entry.objective)}
      tone={entry.tone}>
      {entry.render(active)}
    </RitualPage>
  );

  const stage = (
    <RitualFormatContext.Provider value={stageFormat}>
      <RitualHeroLookContext.Provider value={recording ? heroLook : null}>
        <section
          aria-label={t("ritual.title")}
          aria-roledescription={t("ritual.story.roleDescription")}
          className={cn(
            "relative select-none overflow-hidden",
            recording
              ? "cursor-none"
              : "cursor-pointer rounded-md shadow-[0_30px_80px_-20px_oklch(0.1_0.01_70/0.9)]",
          )}
          onClick={(event) => {
            if (recording) return;
            const box = event.currentTarget.getBoundingClientRect();
            turn(event.clientX - box.left < box.width / 3 ? -1 : 1);
          }}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          style={{ zoom }}>
          <div className='relative bg-[oklch(0.1_0.01_60)]' style={turnStyle}>
            {leaving && (
              <div
                className={cn("absolute inset-0", TURN_OUT[turnKind])}
                key={leaving.id}
                ref={pageRef(turning?.from ?? -1)}>
                {renderStoryPage(leaving, turning?.from ?? 0, true)}
              </div>
            )}
            {turnKind === "iris" && (
              <div className='ritual-turn-glow absolute inset-0 z-10' key='rim'>
                <div
                  className={cn(
                    "absolute inset-0 bg-[oklch(0.82_0.11_82)]",
                    TURN_RIM[turnOpening],
                  )}
                />
              </div>
            )}
            {turnKind === "curtain" &&
              CURTAINS.map((side) => (
                <div
                  className={cn(
                    "ritual-turn-curtain absolute inset-y-0 z-30 w-1/2",
                    side,
                  )}
                  key={side}
                />
              ))}
            <div
              className={cn(
                "relative",
                leaving && TURN_IN[turnKind],
                leaving && turnKind === "iris" && TURN_OPENING[turnOpening],
              )}
              key={page.id}
              ref={pageRef(index)}>
              {renderStoryPage(page, index, true)}
            </div>
          </div>
        </section>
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
                      await prepareRenders();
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
          disabled={busy}
          onClick={() => savePage.mutate()}
          size='sm'
          variant='outline'>
          <CameraIcon />
          {t("ritual.story.savePage")}
        </Button>
        <Button
          disabled={busy}
          onClick={() => saveAll.mutate()}
          size='sm'
          variant='outline'>
          <ImagesIcon />
          {t("ritual.story.saveAll")}
        </Button>
        <RitualVideoMenu
          disabled={busy}
          label={
            !saveVideo.isPending
              ? undefined
              : filmed === null
                ? t("ritual.story.recording")
                : t("ritual.story.filming", {
                    percent: Math.floor(filmed * 100),
                  })
          }
          onFilm={(kind) => saveVideo.mutate(kind)}
          onRecord={() => setRecording("intro")}
        />
        {saveVideo.isPending && (
          <Button
            onClick={() => stopFilm.current?.abort()}
            size='sm'
            variant='ghost'>
            {t("ritual.story.cancel")}
          </Button>
        )}
      </div>

      <div className='flex flex-wrap items-center justify-center gap-x-4 gap-y-2'>
        <RitualChoice
          disabled={busy}
          id='ritual-format'
          label={t("ritual.story.format")}
          onChange={setFormat}
          options={FORMATS.map((option) => ({
            value: option,
            label: t(`ritual.story.${option}`),
          }))}
          value={format}
        />
        <RitualChoice
          disabled={busy}
          id='ritual-hero-look'
          label={t("ritual.story.heroLook")}
          onChange={setHeroLook}
          options={HERO_LOOKS.map((option) => ({
            value: option,
            label: t(`ritual.story.heroLooks.${option}`),
            hint: t(
              option !== "portrait" && !enabled3d
                ? "ritual.story.heroLooks.needs3d"
                : `ritual.story.heroLooks.${option}Hint`,
            ),
            disabled: option !== "portrait" && !enabled3d,
          }))}
          value={heroLook}
        />
      </div>

      {filming &&
        createPortal(
          // The page being filmed, shown while it is.
          <div className='fixed inset-0 z-[1000] flex items-center justify-center bg-[oklch(0.1_0.01_60/0.92)]'>
            <RitualFormatContext.Provider value={format}>
              <RitualHeroLookContext.Provider value={heroLook}>
                <RitualClockContext.Provider value={filming.clock}>
                  <div
                    aria-hidden
                    className='pointer-events-none shrink-0'
                    key={filming.index}
                    ref={filmNode}>
                    {pages[filming.index] &&
                      renderStoryPage(
                        pages[filming.index],
                        filming.index,
                        true,
                      )}
                  </div>
                </RitualClockContext.Provider>
              </RitualHeroLookContext.Provider>
            </RitualFormatContext.Provider>
            <div className='absolute top-4 right-4 flex max-w-xs flex-col items-end gap-2 text-sm'>
              <div className='flex items-center gap-3'>
                <span aria-live='polite'>
                  {filmed === null
                    ? t("ritual.story.recording")
                    : t("ritual.story.filming", {
                        percent: Math.floor(filmed * 100),
                      })}
                </span>
                <Button
                  onClick={() => stopFilm.current?.abort()}
                  size='sm'
                  variant='outline'>
                  {t("ritual.story.cancel")}
                </Button>
              </div>
              <p className='text-right text-muted-foreground text-xs'>
                {t("ritual.story.filmingNote")}
              </p>
            </div>
          </div>,
          document.body,
        )}
      {exporting && (
        <RitualFormatContext.Provider value={format}>
          <RitualHeroLookContext.Provider value={heroLook}>
            <RitualStatic.Provider value>
              <div
                aria-hidden
                className='ritual-static pointer-events-none fixed top-0 left-[-20000px] flex'>
                {exporting.map((at) => {
                  const entry = pages[at];
                  if (!entry) return null;
                  return (
                    <div
                      key={entry.id}
                      ref={(node) => {
                        if (node) exportNodes.current.set(at, node);
                        else exportNodes.current.delete(at);
                      }}>
                      {renderStoryPage(entry, at, false)}
                    </div>
                  );
                })}
              </div>
            </RitualStatic.Provider>
          </RitualHeroLookContext.Provider>
        </RitualFormatContext.Provider>
      )}
    </div>
  );
};

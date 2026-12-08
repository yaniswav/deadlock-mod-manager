import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import {
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ImagesIcon,
  VideoCameraIcon,
} from "@phosphor-icons/react";
import { type Query, useMutation, useQueryClient } from "@tanstack/react-query";
import { join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { PAGE_MS, type RitualStory, turnPage } from "@/lib/ritual/story";
import {
  canvasToPng,
  PAGE_SIZE,
  type RitualFormat,
  renderPage,
} from "@/lib/ritual/story-export";
import { createFilmClock, type FilmClock } from "@/lib/ritual/ritual-clock";
import {
  beginNativeFilm,
  createFramePicturer,
  type FilmReel,
  filmPage,
  prepareFilm,
} from "@/lib/ritual/story-film";
import { cn } from "@/lib/utils";
import {
  RitualClockContext,
  RitualFormatContext,
  RitualStatic,
} from "./ritual-motion";
import { RitualPage } from "./ritual-page";
import { RitualPreload } from "./ritual-preload";
import { RitualWarmup } from "./hero-stage";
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
const CHROME_HEIGHT = 260;
const MAX_ZOOM = 1.6;
const EXPORT_DATA_WAIT_MS = 10_000;

/** How much the page is enlarged to fill the window. */
const useFitZoom = () => {
  const fit = () =>
    Math.min(
      MAX_ZOOM,
      (window.innerWidth - CHROME_WIDTH) / PAGE_SIZE.wide.width,
      (window.innerHeight - CHROME_HEIGHT) / PAGE_SIZE.wide.height,
    );
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    setZoom(fit());
    const onResize = () => setZoom(fit());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return zoom;
};

const FORMATS: RitualFormat[] = ["wide", "tall"];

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
  const zoom = useFitZoom();
  const pages = useMemo(() => storyPages(story), [story]);
  const warmHeroes = useMemo(() => modelHeroes(story), [story]);
  const [index, setIndex] = useState(0);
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

  const turn = (step: number) =>
    setIndex((current) => turnPage(current, pages.length, step));

  const paused =
    hovered || reducedMotion || last || exporting !== null || filming !== null;
  // `index` re-arms the timer on every page turn.
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => turn(1), PAGE_MS);
    return () => window.clearTimeout(timer);
  }, [paused, index, pages.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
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

  /** Lays the pages out off screen in their finished state and pictures them. */
  const picture = async (indices: number[]) => {
    flushSync(() => setExporting(indices));
    try {
      await settleMounted();
      const canvases: HTMLCanvasElement[] = [];
      for (const pageIndex of indices) {
        const node = exportNodes.current.get(pageIndex);
        if (!node) continue;
        await imagesLoaded(node);
        canvases.push(await renderPage(node, format));
      }
      return canvases;
    } finally {
      setExporting(null);
    }
  };

  const savePage = useMutation({
    mutationFn: async () => {
      const [canvas] = await picture([index]);
      const blob = canvas && (await canvasToPng(canvas));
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
      const canvases = await picture(pages.map((_, pageIndex) => pageIndex));
      let saved = 0;
      for (const [at, canvas] of canvases.entries()) {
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
    const endNativeFilm = await beginNativeFilm(format);
    const picture = createFramePicturer(endNativeFilm !== null);
    try {
      for (const at of pages.keys()) {
        const clock = createFilmClock();
        flushSync(() => setFilming({ index: at, clock }));
        const node = filmNode.current;
        if (!node) continue;
        await filmPage({
          picture,
          reel,
          node,
          clock,
          format,
          signal,
          settle: async () => {
            await settleMounted();
            await imagesLoaded(node);
          },
          onFrame: (progress) => setFilmed((at + progress) / pages.length),
        });
      }
    } finally {
      setFilming(null);
      await endNativeFilm?.();
    }
  };
  const saveVideo = useMutation({
    mutationFn: async () => {
      const { extension, createReel } = await prepareFilm(format);
      if (!extension) throw new RuntimeError("Video recording is unsupported");
      // Asked first: filming takes minutes, and nothing should be lost to a dialog at the end.
      const path = await pickSavePath("the-ritual", extension);
      if (!path) return false;
      const controller = new AbortController();
      stopFilm.current = controller;
      const reel = createReel();
      try {
        await film(reel, controller.signal);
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

  return (
    <div className='flex flex-col items-center gap-4'>
      <RitualWarmup heroes={warmHeroes} story={story} />
      <RitualPreload story={story} />
      <section
        aria-label={t("ritual.title")}
        aria-roledescription={t("ritual.story.roleDescription")}
        className='relative cursor-pointer select-none overflow-hidden rounded-md shadow-[0_30px_80px_-20px_oklch(0.1_0.01_70/0.9)]'
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          turn(event.clientX - box.left < box.width / 3 ? -1 : 1);
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        style={{ zoom }}>
        <div key={page.id}>{renderStoryPage(page, index, true)}</div>
      </section>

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
        <span className='text-muted-foreground text-xs' id='ritual-format'>
          {t("ritual.story.format")}
        </span>
        <div
          aria-labelledby='ritual-format'
          className='flex rounded-md border p-0.5'
          role='radiogroup'>
          {FORMATS.map((option) => (
            <button
              aria-checked={format === option}
              className={cn(
                "rounded px-2 py-1 text-xs tabular-nums transition-colors",
                format === option
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              disabled={busy}
              key={option}
              onClick={() => setFormat(option)}
              role='radio'
              type='button'>
              {t(`ritual.story.${option}`)}
            </button>
          ))}
        </div>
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
        <Button
          disabled={busy}
          onClick={() => saveVideo.mutate()}
          size='sm'
          variant='outline'>
          <VideoCameraIcon />
          {!saveVideo.isPending
            ? t("ritual.story.saveVideo")
            : filmed === null
              ? t("ritual.story.recording")
              : t("ritual.story.filming", {
                  percent: Math.floor(filmed * 100),
                })}
        </Button>
        {saveVideo.isPending && (
          <Button
            onClick={() => stopFilm.current?.abort()}
            size='sm'
            variant='ghost'>
            {t("ritual.story.cancel")}
          </Button>
        )}
      </div>

      {filming &&
        createPortal(
          // The page is filmed in plain sight: capturing it off screen makes the webview resize the whole window each frame.
          <div className='fixed inset-0 z-[1000] flex items-center justify-center bg-[oklch(0.1_0.01_60/0.92)]'>
            <RitualFormatContext.Provider value={format}>
              <RitualClockContext.Provider value={filming.clock}>
                <div
                  aria-hidden
                  className='pointer-events-none shrink-0'
                  key={filming.index}
                  ref={filmNode}>
                  {pages[filming.index] &&
                    renderStoryPage(pages[filming.index], filming.index, true)}
                </div>
              </RitualClockContext.Provider>
            </RitualFormatContext.Provider>
            <div className='absolute top-4 right-4 flex items-center gap-3 text-sm'>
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
          </div>,
          document.body,
        )}
      {exporting && (
        <RitualFormatContext.Provider value={format}>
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
        </RitualFormatContext.Provider>
      )}
    </div>
  );
};

import { useEffect, useState } from "react";
import { PAGE_SIZE, type RitualFormat } from "@/lib/ritual/story-export";

// Room the sidebar, the controls and the page's padding take from the window.
const CHROME_WIDTH = 340;
const CHROME_HEIGHT = 300;
const MAX_ZOOM = 1.6;

/** How much the page is enlarged to fill the window, or all of it when `bare`. */
export const useFitZoom = (format: RitualFormat, bare: boolean) => {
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

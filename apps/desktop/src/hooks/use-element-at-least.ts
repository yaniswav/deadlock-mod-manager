import { useEffect, useRef, useState } from "react";

/** Whether the element `ref` is attached to is at least `minPx` wide; renders only when that flips. */
export const useElementAtLeast = (minPx: number) => {
  const ref = useRef<HTMLDivElement>(null);
  const [atLeast, setAtLeast] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) =>
      setAtLeast((entry?.contentRect.width ?? 0) >= minPx),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [minPx]);
  return { ref, atLeast };
};

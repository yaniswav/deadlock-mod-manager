import { toast } from "@deadlock-mods/ui/components/sonner";

const UNDO_MS = 8000;

type ResetWithUndo<T> = {
  read: () => T;
  reset: () => void;
  restore: (before: T) => void;
  message: string;
  undoLabel: string;
};

/** Resets one part of the look; Undo puts back exactly what was there. */
export const resetWithUndo = <T>({
  read,
  reset,
  restore,
  message,
  undoLabel,
}: ResetWithUndo<T>) => {
  const before = read();
  reset();
  // A second click changed nothing, and its Undo would hide the first one's.
  if (JSON.stringify(read()) === JSON.stringify(before)) return;
  toast(message, {
    duration: UNDO_MS,
    action: { label: undoLabel, onClick: () => restore(before) },
  });
};

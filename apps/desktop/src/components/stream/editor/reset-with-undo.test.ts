import { expect, it, mock } from "bun:test";

type ToastOptions = { action: { onClick: () => void } };
const shown: ToastOptions[] = [];
mock.module("@deadlock-mods/ui/components/sonner", () => ({
  toast: (_message: string, options: ToastOptions) => shown.push(options),
}));

const { resetWithUndo } = await import("./reset-with-undo");

it("puts back what was there, and offers nothing when the reset changed nothing", () => {
  const defaults = { x: 0 };
  const moved = { x: 42 };
  let look = moved;
  const reset = () =>
    resetWithUndo({
      read: () => look,
      reset: () => {
        look = { ...defaults };
      },
      restore: (before) => {
        look = before;
      },
      message: "Reset",
      undoLabel: "Undo",
    });

  reset();
  expect(look).toEqual(defaults);
  reset();
  expect(shown).toHaveLength(1);

  shown[0]?.action.onClick();
  expect(look).toBe(moved);
});

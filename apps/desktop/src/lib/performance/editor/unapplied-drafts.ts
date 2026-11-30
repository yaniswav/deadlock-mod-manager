import { create } from "zustand";

/**
 * Edits that live in component state and a route change would drop: the
 * settings editor's unapplied drafts, the unsaved autoexec, an unsaved load
 * order and an unsaved proxy form. One field per editor, so one unmounting
 * never clears another's.
 */
export const useUnappliedDrafts = create<{
  unapplied: boolean;
  autoexecUnsaved: boolean;
  modOrderUnsaved: boolean;
  proxyUnsaved: boolean;
}>()(() => ({
  unapplied: false,
  autoexecUnsaved: false,
  modOrderUnsaved: false,
  proxyUnsaved: false,
}));

export const hasUnappliedDrafts = () =>
  Object.values(useUnappliedDrafts.getState()).some(Boolean);

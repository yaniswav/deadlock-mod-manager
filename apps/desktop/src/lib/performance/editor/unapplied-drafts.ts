import { create } from "zustand";

/**
 * Edits that live in component state and a route change would drop: the
 * settings editor's unapplied drafts and the unsaved autoexec. One field per
 * editor, so one unmounting never clears the other's.
 */
export const useUnappliedDrafts = create<{
  unapplied: boolean;
  autoexecUnsaved: boolean;
}>()(() => ({
  unapplied: false,
  autoexecUnsaved: false,
}));

export const hasUnappliedDrafts = () => {
  const { unapplied, autoexecUnsaved } = useUnappliedDrafts.getState();
  return unapplied || autoexecUnsaved;
};

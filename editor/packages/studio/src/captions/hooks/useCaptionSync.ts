import { useCallback, useRef } from "react";
import { useCaptionStore } from "../store";
import { useMountEffect } from "../../hooks/useMountEffect";
import { trackEvent } from "../../telemetry/client";
import { applyCaptionOverrides, buildCaptionOverrides } from "../overrides";
import { CaptionOverrideFile } from "../captionOverrideFile";

interface Session {
  projectId: string;
  source: string;
  file: CaptionOverrideFile;
}
const SAVE_ERROR = "Caption changes couldn't be saved";

/** Serializes caption snapshots through the existing conditional file API. */
export function useCaptionSync(projectId: string | null) {
  const projectIdRef = useRef(projectId);
  const mountedRef = useRef(true);
  projectIdRef.current = projectId;
  const sessionRef = useRef<Session | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressSaveRef = useRef(false);
  const pendingRef = useRef(false);
  const editSeqRef = useRef(0);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const session = useCallback(() => {
    const source = useCaptionStore.getState().sourceFilePath;
    const pid = projectIdRef.current;
    if (!pid || !source) return null;
    const current = sessionRef.current;
    if (current?.projectId === pid && current.source === source) return current;
    const next = { projectId: pid, source, file: new CaptionOverrideFile(pid) };
    sessionRef.current = next;
    return next;
  }, []);

  const isCurrent = useCallback(
    (target: Session) =>
      mountedRef.current &&
      projectIdRef.current === target.projectId &&
      useCaptionStore.getState().sourceFilePath === target.source &&
      sessionRef.current === target,
    [],
  );

  const save = useCallback(() => {
    const state = useCaptionStore.getState();
    const target = session();
    if (!state.model || !target) {
      pendingRef.current = false;
      return;
    }
    const seqAtSave = editSeqRef.current;
    // Capture before awaiting: switching/reset must not redirect a queued save.
    let content: string;
    try {
      content = JSON.stringify(buildCaptionOverrides(state.model, target.source), null, 2);
    } catch (error) {
      state.setSyncError(SAVE_ERROR);
      trackEvent("studio_caption_autosave_failed", { error: String(error) });
      return Promise.resolve();
    }
    const task = (inFlightRef.current ?? Promise.resolve())
      .then(() => target.file.write(content))
      .then(() => {
        if (!isCurrent(target)) return;
        useCaptionStore.getState().setAnimationActive(true);
        if (editSeqRef.current === seqAtSave) pendingRef.current = false;
        useCaptionStore.getState().setSyncError(null);
      })
      .catch((error: unknown) => {
        trackEvent("studio_caption_autosave_failed", { error: String(error) });
        if (isCurrent(target)) useCaptionStore.getState().setSyncError(SAVE_ERROR);
      });
    inFlightRef.current = task;
    return task;
  }, [session, isCurrent]);

  const flush = useCallback(async () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    await inFlightRef.current;
    while (pendingRef.current) {
      await save();
      if (useCaptionStore.getState().syncError) throw new Error(SAVE_ERROR);
    }
  }, [save]);

  useMountEffect(() => {
    mountedRef.current = true;
    let prevModel = useCaptionStore.getState().model;
    const unsub = useCaptionStore.subscribe((state) => {
      if (state.model === prevModel) return;
      prevModel = state.model;
      if (suppressSaveRef.current) {
        suppressSaveRef.current = false;
        return;
      }
      if (!state.isEditMode || !state.model) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      pendingRef.current = true;
      editSeqRef.current++;
      debounceRef.current = setTimeout(save, 800);
    });
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!pendingRef.current) return;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
        save();
      }
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    useCaptionStore.getState().setRetrySave(save);
    return () => {
      mountedRef.current = false;
      unsub();
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
        if (pendingRef.current) save();
      }
      useCaptionStore.getState().setRetrySave(null);
    };
  });

  const loadOverrides = useCallback(async () => {
    const model = useCaptionStore.getState().model;
    const target = session();
    if (!model || !target) return;
    const seq = editSeqRef.current;
    useCaptionStore.getState().setOverridesLoaded(false);
    try {
      const content = await target.file.read();
      if (!isCurrent(target)) return;
      if (content !== null) {
        // A slow read must not replace edits made since activation or after undo.
        if (editSeqRef.current !== seq || useCaptionStore.getState().model !== model) {
          throw new Error("Caption edits changed while loading");
        }
        const restored = applyCaptionOverrides(model, target.source, JSON.parse(content));
        useCaptionStore.getState().setAnimationActive(!Array.isArray(JSON.parse(content)));
        suppressSaveRef.current = true;
        useCaptionStore.getState().setModel(restored);
        pendingRef.current = false;
        if (debounceRef.current) {
          clearTimeout(debounceRef.current);
          debounceRef.current = null;
        }
      }
      target.file.acceptRead();
      if (model.animationEmbedded) useCaptionStore.getState().setAnimationActive(true);
      useCaptionStore.getState().setOverridesLoaded(true);
      useCaptionStore.getState().setSyncError(null);
    } catch (error) {
      trackEvent("studio_caption_load_failed", { error: String(error) });
      if (isCurrent(target)) {
        useCaptionStore
          .getState()
          .setSyncError("Caption overrides couldn't be loaded — earlier edits are protected");
      }
    }
  }, [session, isCurrent]);

  return { save, flush, loadOverrides };
}

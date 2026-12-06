import type { RefObject } from "react";
import { applyCaptionMotion, type CaptionMotionWindow } from "@hyperframes/core/caption-motion";
import { useMountEffect } from "../../hooks/useMountEffect";
import { buildCaptionOverrides } from "../overrides";
import { useCaptionStore } from "../store";
import type { CaptionModel } from "../types";

/** Use the same tween plan as frame export, preserving the local playhead and iframe. */
export function useCaptionMotionPreview(iframeRef: RefObject<HTMLIFrameElement | null>): void {
  useMountEffect(() => {
    let lastModel: CaptionModel | null = null;
    let lastDocument: Document | null = null;
    let lastActive = false;
    const publish = (ready: boolean, error: boolean) => {
      const state = useCaptionStore.getState();
      if (state.animationReady !== ready || state.animationError !== error)
        state.setAnimationPreview(ready, error);
    };
    const render = () => {
      const state = useCaptionStore.getState();
      const frame = iframeRef.current;
      if (!state.overridesLoaded) {
        lastModel = null;
        publish(false, false);
        return;
      }
      if (!state.model || !state.sourceFilePath || !frame?.contentDocument || !frame.contentWindow)
        return;
      const doc = frame.contentDocument;
      if (lastModel === state.model && lastDocument === doc && lastActive === state.animationActive)
        return;
      lastActive = state.animationActive;
      if (!state.animationActive && !state.model.animationEmbedded) {
        const available = !!(frame.contentWindow as unknown as CaptionMotionWindow).__timelines
          ?.captions;
        lastModel = state.model;
        lastDocument = doc;
        publish(available, false);
        return;
      }
      try {
        const applied = applyCaptionMotion(
          doc,
          frame.contentWindow as unknown as CaptionMotionWindow,
          buildCaptionOverrides(state.model, state.sourceFilePath),
        );
        if (applied) {
          lastModel = state.model;
          lastDocument = doc;
        }
        publish(applied, false);
      } catch {
        lastModel = state.model;
        lastDocument = doc;
        publish(true, true);
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source === iframeRef.current?.contentWindow && event.data?.source === "hf-preview")
        render();
    };
    const unsubscribe = useCaptionStore.subscribe(render);
    window.addEventListener("message", onMessage);
    render();
    return () => {
      unsubscribe();
      window.removeEventListener("message", onMessage);
    };
  });
}

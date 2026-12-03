// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installReactActEnvironment } from "./domSelectionTestHarness";
import { useTimelineAssetDropOps } from "./useTimelineAssetDropOps";
import type { RecordEditInput } from "../utils/studioFileHistory";

vi.mock("../utils/studioHelpers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/studioHelpers")>()),
  resolveDroppedAssetDuration: async (_projectId: string, path: string) =>
    path.endsWith("first.mp4") ? 4 : 5,
}));

const unmounts: (() => void)[] = [];
afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

function composition(duration: number) {
  return `<div id="main" data-composition-id="main" data-width="640" data-height="360" data-duration="${duration}"><div id="existing" class="clip" data-start="0" data-duration="2"></div></div>`;
}

function mountDrop(source: string, activePath = "index.html", audio: boolean | null = true) {
  installReactActEnvironment();
  const files: Record<string, string> = { [activePath]: source };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      if (input.includes("/media/metadata"))
        return Response.json({ metadata: { hasAudio: audio } });
      const path = decodeURIComponent(input.split("/files/")[1] ?? "");
      return Response.json({ content: files[path] });
    }),
  );
  const writeFile = vi.fn(async (path: string, content: string, expected?: string) => {
    expect(files[path]).toBe(expected);
    files[path] = content;
  });
  const recordEdit = vi.fn(async (_entry: RecordEditInput) => {});
  const showToast = vi.fn();
  const reloadPreview = vi.fn();
  let handlers: ReturnType<typeof useTimelineAssetDropOps> | undefined;
  function Harness() {
    handlers = useTimelineAssetDropOps({
      projectIdRef: { current: "project" },
      activeCompPath: activePath,
      timelineElements: [],
      showToast,
      writeProjectFile: writeFile,
      recordEdit,
      domEditSaveTimestampRef: { current: 0 },
      reloadPreview,
      uploadProjectFiles: async () => ["assets/first.mp4", "assets/second.mp4"],
    });
    return null;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<Harness />));
  unmounts.push(() => act(() => root.unmount()));
  if (!handlers) throw new Error("Drop handlers were not mounted");
  return { handlers, files, writeFile, recordEdit, showToast, reloadPreview };
}

describe("media insertion duration", () => {
  it("extends the composition to the inserted clip end in the same undo entry", async () => {
    const before = composition(6);
    const test = mountDrop(before);
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/clip.mp4", { start: 2, track: 1 }, 11.97),
    );
    const after = test.files["index.html"];
    expect(after).toContain(
      'data-composition-id="main" data-width="640" data-height="360" data-duration="13.97"',
    );
    expect(after).toContain('data-start="2" data-duration="11.97"');
    expect(after).toContain('id="existing"');
    expect(test.recordEdit).toHaveBeenCalledOnce();
    expect(test.recordEdit.mock.calls[0]?.[0].files).toEqual({ "index.html": { before, after } });
    expect(test.showToast).not.toHaveBeenCalled();
    expect(test.reloadPreview).toHaveBeenCalledOnce();
  });

  it("keeps the existing duration when the imported clip already fits", async () => {
    const test = mountDrop(composition(20));
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/photo.png", { start: 1, track: 0 }, 3),
    );
    expect(test.files["index.html"]).toContain('data-duration="20"');
  });

  it("extends only the active nested composition", async () => {
    const before = `<template>${composition(6)}</template>`;
    const test = mountDrop(before, "compositions/chapter.html");
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/clip.mp4", { start: 5, track: 0 }, 4),
    );
    expect(test.files["compositions/chapter.html"]).toContain('data-duration="9"');
    expect(test.files["compositions/chapter.html"]).toContain('src="../assets/clip.mp4"');
    expect(Object.keys(test.files)).toEqual(["compositions/chapter.html"]);
  });

  it("extends sequential file drops through the final clip and preserves each undo baseline", async () => {
    const before = composition(6);
    const test = mountDrop(before);
    await act(() => test.handlers.handleTimelineFileDrop([], { start: 4, track: 2 }));
    const after = test.files["index.html"];
    expect(after).toContain('data-duration="13"');
    expect(after).toContain('data-start="4" data-duration="4"');
    expect(after).toContain('data-start="8" data-duration="5"');
    expect(test.recordEdit).toHaveBeenCalledTimes(2);
    const first = test.recordEdit.mock.calls[0]?.[0].files["index.html"];
    const second = test.recordEdit.mock.calls[1]?.[0].files["index.html"];
    expect(first?.before).toBe(before);
    expect(first?.after).toBe(second?.before);
    expect(second?.after).toBe(after);
    expect(test.showToast).not.toHaveBeenCalled();
  });
});

describe("inserted video audio", () => {
  it("preserves source audio without muting an audible video", async () => {
    const test = mountDrop(composition(6));
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/clip.mp4", { start: 0, track: 0 }, 3),
    );
    expect(test.files["index.html"]).toContain('data-has-audio="true"');
    expect(test.files["index.html"]).not.toContain(" muted");
  });

  it("marks genuinely silent video without inventing an audio track", async () => {
    const test = mountDrop(composition(6), "index.html", false);
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/silent.mp4", { start: 0, track: 0 }, 3),
    );
    expect(test.files["index.html"]).toContain('data-has-audio="false" muted');
    expect(test.showToast).not.toHaveBeenCalled();
  });

  it("leaves the source and undo history intact when audio capability is unknown", async () => {
    const before = composition(6);
    const test = mountDrop(before, "index.html", null);
    await act(() =>
      test.handlers.handleTimelineAssetDrop("assets/clip.mp4", { start: 0, track: 0 }, 10),
    );
    expect(test.files["index.html"]).toBe(before);
    expect(test.writeFile).not.toHaveBeenCalled();
    expect(test.recordEdit).not.toHaveBeenCalled();
    expect(test.showToast).toHaveBeenCalledWith(
      "Could not check the video's audio. Try inserting it again.",
    );
  });
});

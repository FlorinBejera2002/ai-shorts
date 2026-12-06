import { afterEach, describe, expect, it } from "vitest";
import { useCaptionStore } from "./store";
import { buildCaptionModel } from "./parser";
import { buildCaptionOverrides } from "./overrides";

afterEach(() => useCaptionStore.getState().reset());
describe("animation edit scope", () => {
  it("edits selected words across groups, preserves neighbours and persists undo/redo", () => {
    const store = useCaptionStore.getState();
    store.setModel(
      buildCaptionModel(
        [0, 1, 2].map((i) => ({ id: `w${i}`, text: `word${i}`, start: i, end: i + 0.9 })),
        { width: 640, height: 360, duration: 3, wordsPerGroup: 1 },
      ),
    );
    store.selectSegment("segment-0");
    store.selectSegment("segment-2", true);
    store.updateSelectedAnimation("entrance", { preset: "pop", duration: 0.6 });
    const model = useCaptionStore.getState().model!;
    expect(model.segments.get("segment-0")?.animation.entrance?.preset).toBe("pop");
    expect(model.segments.get("segment-1")?.animation).toEqual({});
    expect(model.segments.get("segment-2")?.animation.entrance?.duration).toBe(0.6);
    expect(model.groups.get("group-0")?.animation.entrance.preset).toBe("fade");
    const saved = buildCaptionOverrides(model, "captions.html");
    expect(saved.animation.words).toHaveLength(2);
    expect(store.undo()?.segments.get("segment-0")?.animation).toEqual({});
    expect(buildCaptionOverrides(store.redo()!, "captions.html")).toEqual(saved);
    const animation = {
      ...model.groups.get("group-0")!.animation,
      entrance: { ...model.groups.get("group-0")!.animation.entrance, preset: "slide-up" },
    };
    store.applyAnimationToAll(animation);
    const applied = useCaptionStore.getState().model!;
    expect(
      [...applied.groups.values()].every((group) => group.animation.entrance.preset === "slide-up"),
    ).toBe(true);
    expect(
      [...applied.segments.values()].every((word) => Object.keys(word.animation).length === 0),
    ).toBe(true);
    expect(buildCaptionOverrides(store.undo()!, "captions.html")).toEqual(saved);
  });
});

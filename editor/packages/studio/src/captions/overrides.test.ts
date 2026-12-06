import { describe, expect, it } from "vitest";
import { parseCaptionOverrideDocument } from "@hyperframes/core/caption-overrides";
import { buildCaptionModel } from "./parser";
import { applyCaptionOverrides, buildCaptionOverrides } from "./overrides";
import { useCaptionStore } from "./store";

const source = "compositions/captions.html";
const model = () =>
  buildCaptionModel(
    [
      { id: "hello", text: "Bună", start: 0, end: 0.3 },
      { id: "world", text: "țară", start: 0.3, end: 0.7 },
    ],
    { width: 1080, height: 1920, duration: 1, wordsPerGroup: 1 },
  );

describe("versioned caption persistence", () => {
  it("round-trips defaults, every phase, all parameters and per-word overrides", () => {
    const original = model();
    original.defaultAnimation.entrance.duration = 0.65;
    const group = original.groups.get("group-0")!;
    group.animation.entrance = {
      preset: "slide-up",
      duration: 0.45,
      ease: "power1.inOut",
      stagger: 0.12,
      staggerDirection: "end",
      intensity: 0.65,
    };
    group.animation.highlight = {
      ...group.animation.entrance,
      preset: "scale-pop",
      staggerDirection: "center",
    };
    group.animation.exit = { ...group.animation.entrance, preset: "shrink", duration: 0 };
    const segment = original.segments.get("segment-0")!;
    segment.animation = {
      entrance: { ...group.animation.entrance, preset: "pop" },
      highlight: null,
    };
    segment.style = { x: 17, fontSize: 64, fontWeight: "800", scaleX: 1.2, scaleY: 1.2 };
    const saved = buildCaptionOverrides(original, source);
    const restored = applyCaptionOverrides(model(), source, JSON.parse(JSON.stringify(saved)));
    expect(buildCaptionOverrides(restored, source)).toEqual(saved);
    expect(restored.segments.get("segment-0")?.style.fontWeight).toBe("800");
    expect(model().defaultAnimation.entrance.duration).toBe(0.2);
  });

  it("matches group membership and transcript IDs after transient group IDs/order change", () => {
    const original = model();
    original.groups.get("group-0")!.animation.exit.duration = 0.7;
    const saved = buildCaptionOverrides(original, source);
    const fresh = model();
    const first = fresh.groups.get("group-0")!;
    fresh.groups.delete("group-0");
    fresh.groups.set("renamed", { ...first, id: "renamed" });
    fresh.groupOrder = ["group-1", "renamed"];
    expect(
      applyCaptionOverrides(fresh, source, saved).groups.get("renamed")?.animation.exit.duration,
    ).toBe(0.7);
  });

  it("reads legacy styles and never assigns a removed ID's override to an index neighbour", () => {
    const restored = applyCaptionOverrides(model(), source, [
      { wordId: "removed", wordIndex: 0, fontSize: 999 },
      { wordIndex: 1, x: 19 },
    ]);
    expect(restored.segments.get("segment-0")?.style).toEqual({});
    expect(restored.segments.get("segment-1")?.style.x).toBe(19);
    expect(restored.defaultAnimation).toEqual(model().defaultAnimation);
  });

  it.each([
    ["future version", (doc: ReturnType<typeof buildCaptionOverrides>) => ({ ...doc, version: 2 })],
    [
      "infinite duration",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.entrance.duration = Infinity;
        return doc;
      },
    ],
    [
      "unknown preset",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.exit.preset = "run-code";
        return doc;
      },
    ],
    [
      "unknown ease",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.entrance.ease = "custom()";
        return doc;
      },
    ],
    [
      "random stagger",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.exit.staggerDirection = "random";
        return doc;
      },
    ],
    [
      "negative stagger",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.exit.stagger = -0.01;
        return doc;
      },
    ],
    [
      "excessive intensity",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.defaults.exit.intensity = 1.01;
        return doc;
      },
    ],
    [
      "duplicate membership",
      (doc: ReturnType<typeof buildCaptionOverrides>) => {
        doc.animation.groups[1].wordIds = ["hello"];
        return doc;
      },
    ],
  ])("rejects %s without modifying the model", (_name, corrupt) => {
    const fresh = model();
    expect(() =>
      applyCaptionOverrides(fresh, source, corrupt(buildCaptionOverrides(model(), source))),
    ).toThrow();
    expect(fresh).toEqual(model());
  });

  it("rejects mismatched composition/grouping rather than silently dropping saved animation", () => {
    const saved = buildCaptionOverrides(model(), source);
    expect(() => applyCaptionOverrides(model(), "other.html", saved)).toThrow(
      "another composition",
    );
    saved.animation.groups[0].wordIds = ["changed"];
    expect(() => applyCaptionOverrides(model(), source, saved)).toThrow("grouping");
  });

  it("preserves animation snapshots through undo/redo and serializes the selected snapshot", () => {
    const store = useCaptionStore.getState();
    store.reset();
    store.setModel(model());
    store.updateGroupAnimation("group-0", "entrance", { duration: 0.75 });
    const saved = buildCaptionOverrides(useCaptionStore.getState().model!, source);
    expect(store.undo()?.groups.get("group-0")?.animation.entrance.duration).toBe(0.2);
    expect(buildCaptionOverrides(store.redo()!, source)).toEqual(saved);
    store.reset();
  });

  it("fills defaults when the first highlight edit supplies only a preset", () => {
    const store = useCaptionStore.getState();
    store.reset();
    store.setModel(model());
    store.updateGroupAnimation("group-0", "highlight", { preset: "scale-pop" });
    const saved = buildCaptionOverrides(useCaptionStore.getState().model!, source);
    expect(saved.animation.groups[0].animation.highlight).toEqual({
      ...model().defaultAnimation.entrance,
      preset: "scale-pop",
    });
    store.reset();
  });

  it("validates empty legacy data and rejects non-data roots/entries", () => {
    expect(parseCaptionOverrideDocument([])).toEqual([]);
    for (const value of [null, {}, [null], [{ wordIndex: -1 }], [{ wordId: "x", x: NaN }]]) {
      expect(() => parseCaptionOverrideDocument(value)).toThrow();
    }
  });
});

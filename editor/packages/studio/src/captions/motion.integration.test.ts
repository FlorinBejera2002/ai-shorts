// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { gsap } from "gsap";
import {
  applyCaptionMotion,
  CAPTION_MOTION_PRESETS,
  planCaptionMotion,
  type MotionGroup,
} from "@hyperframes/core/caption-motion";
import type {
  CaptionOverrideDocument,
  CaptionMotionSet,
} from "@hyperframes/core/caption-overrides";

const phase = {
  preset: "fade",
  duration: 0.2,
  ease: "power2.out",
  stagger: 0,
  staggerDirection: "start" as const,
  intensity: 1,
};
function fixture(entrance = "pop", exit = "fade", highlight = "scale-pop", end = 2) {
  document.body.innerHTML = `<div class="caption-group" data-start="0.5" data-end="${end}"><span class="word" id="w0" data-start="0.5" data-end="0.7">Bună</span><span class="word" id="w1" data-start="0.7" data-end="${end}">țară</span></div>`;
  const animation: CaptionMotionSet = {
    entrance: { ...phase, preset: entrance },
    exit: { ...phase, preset: exit },
    highlight: { ...phase, preset: highlight },
  };
  const saved: CaptionOverrideDocument = {
    version: 1,
    source: "captions.html",
    words: [],
    animation: { defaults: animation, groups: [{ wordIds: ["w0", "w1"], animation }], words: [] },
  };
  const timeline = gsap.timeline({ paused: true }).to({}, { duration: 3 });
  const win = { gsap, __timelines: { captions: timeline } };
  return { saved, timeline, win };
}
afterEach(() => {
  gsap.globalTimeline.clear();
  document.body.innerHTML = "";
});

describe("shared caption motion", () => {
  it("uses preserved source times after the visibility window has been projected", () => {
    const { saved, timeline, win } = fixture("none", "none", "none");
    for (const element of document.querySelectorAll<HTMLElement>("[data-start]")) {
      element.dataset.captionSourceStart = element.dataset.start;
      element.dataset.captionSourceEnd = element.dataset.end;
      element.dataset.start = "0";
      element.dataset.end = "0.2";
    }
    applyCaptionMotion(document, win, saved);
    timeline.time(1.25, true);
    expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("1");
    timeline.time(0.25, true);
    expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("0");
    timeline.time(1.25, true);
    expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("1");
  });
  it.each(CAPTION_MOTION_PRESETS.entrance)(
    "renders %s with callback-suppressed forward/reverse seeks",
    (preset) => {
      const { saved, timeline, win } = fixture(preset);
      expect(applyCaptionMotion(document, win, saved)).toBe(true);
      timeline.time(0.55, true);
      const target = document.querySelector<HTMLElement>("[data-caption-motion]")!;
      const first = target.style.cssText;
      timeline.time(1.5, true);
      timeline.time(0.55, true);
      expect(target.style.cssText).toBe(first);
      timeline.time(0.4, true);
      expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("0");
      timeline.time(2.1, true);
      expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("0");
    },
  );

  it.each(CAPTION_MOTION_PRESETS.exit)("renders %s exits deterministically", (preset) => {
    const { saved, timeline, win } = fixture("none", preset, "none");
    applyCaptionMotion(document, win, saved);
    timeline.time(1.9, true);
    const target = document.querySelector<HTMLElement>("[data-caption-motion]")!;
    const snapshot = target.style.cssText;
    timeline.time(3, true);
    timeline.time(1.9, true);
    expect(target.style.cssText).toBe(snapshot);
  });

  it("replaces its managed timeline across independent callers without growing or moving the playhead", () => {
    const { saved, timeline, win } = fixture();
    timeline.time(0.65, true);
    applyCaptionMotion(document, win, saved);
    const count = timeline.getChildren().length;
    saved.animation.groups[0].animation.entrance.preset = "slide-left";
    applyCaptionMotion(document, win, saved);
    expect(timeline.getChildren().length).toBe(count);
    expect(timeline.time()).toBe(0.65);
    expect(document.querySelectorAll("[data-caption-motion]")).toHaveLength(2);
    expect(document.querySelectorAll("[data-caption-highlight]")).toHaveLength(2);
  });

  it("hides staggered words until their entrance and clears authored motion before a live update", () => {
    const { saved, timeline, win } = fixture("pop", "shrink", "none");
    saved.animation.groups[0].animation.entrance.stagger = 0.1;
    applyCaptionMotion(document, win, saved);
    timeline.time(0.55, true);
    const second = document
      .getElementById("w1")!
      .querySelector<HTMLElement>("[data-caption-motion]")!;
    expect(second.style.opacity).toBe("0");
    // An authored generator tween on the owned layer must not override later edits.
    timeline.to(second, { x: 999, duration: 0.1 }, 0.5);
    applyCaptionMotion(document, win, saved);
    timeline.time(0.8, true);
    expect(Number(gsap.getProperty(second, "x"))).toBe(0);
  });

  it("clamps duration and stagger inside short cues and preserves nested source-clock timing", () => {
    const { saved, timeline, win } = fixture("pop", "shrink", "scale-pop", 0.52);
    saved.animation.groups[0].animation.entrance = {
      ...phase,
      preset: "pop",
      duration: 2,
      stagger: 0.5,
    };
    applyCaptionMotion(document, win, saved);
    const outer = gsap.timeline({ paused: true }).to({}, { duration: 5 });
    timeline.paused(false);
    outer.add(timeline, 2);
    outer.time(2.51, true);
    expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("1");
    outer.time(2.53, true);
    expect(document.querySelector<HTMLElement>(".caption-group")!.style.opacity).toBe("0");
  });

  it("rejects unsupported effects before altering the current animation", () => {
    const { saved, timeline, win } = fixture();
    applyCaptionMotion(document, win, saved);
    const count = timeline.getChildren().length;
    saved.animation.groups[0].animation.entrance.preset = "slam";
    expect(() => applyCaptionMotion(document, win, saved)).toThrow("Unsupported");
    expect(timeline.getChildren().length).toBe(count);
  });

  it("plans end/center stagger and every step inside the cue", () => {
    const animation: CaptionMotionSet = {
      entrance: { ...phase, stagger: 0.1, staggerDirection: "end" },
      highlight: null,
      exit: { ...phase, stagger: 0.1, staggerDirection: "center" },
    };
    const groups: MotionGroup[] = [
      {
        id: "g",
        start: 1,
        end: 2,
        words: [0, 1, 2].map((i) => ({
          id: `w${i}`,
          start: 1,
          end: 2,
          animation,
          activeColor: "white",
          dimColor: "gray",
        })),
      },
    ];
    const steps = planCaptionMotion(groups);
    const entrances = steps.filter((step) => step.layer === "motion" && step.from && step.at < 1.5);
    expect(entrances.map((step) => step.id)).toEqual(["w2", "w1", "w0"]);
    for (const step of steps.filter((step) => step.from)) {
      expect(step.at).toBeGreaterThanOrEqual(1);
      expect(step.at + Number(step.to.duration)).toBeLessThanOrEqual(2);
    }
  });
});

import type { CaptionOverrideDocument } from "./captionOverrideDocument";
import {
  appendCaptionMotionPlan,
  planCaptionMotion,
  type MotionGroup,
  type MotionStep,
  type MotionTimeline,
} from "./captionMotion";
export {
  CAPTION_MOTION_PRESETS,
  planCaptionMotion,
  appendCaptionMotionPlan,
} from "./captionMotion";
export type { MotionGroup, MotionWord, MotionStep } from "./captionMotion";

interface RootTimeline extends MotionTimeline {
  __captionMotionTimeline?: RootTimeline;
  duration(): number;
  time(): number;
  time(value: number, suppressEvents?: boolean): RootTimeline;
  add(child: RootTimeline, at: number): unknown;
  remove(child: RootTimeline): unknown;
  kill(): unknown;
  paused(value: boolean): unknown;
  to(target: object, vars: Record<string, unknown>, at: number): unknown;
  getTweensOf(target: Element): { kill(target: Element, props?: string): void }[];
}
export interface CaptionMotionWindow {
  gsap?: {
    timeline(options: { paused: boolean }): RootTimeline;
    set(target: Element, vars: Record<string, unknown>): void;
  };
  __timelines?: Record<string, RootTimeline>;
}

/** Dedicated inner layers keep animation transforms separate from manual word positioning. */
function layer(word: HTMLElement, name: "motion" | "highlight"): HTMLElement {
  const parent = name === "highlight" ? layer(word, "motion") : word;
  const existing = parent.querySelector<HTMLElement>(`:scope > [data-caption-${name}]`);
  if (existing) return existing;
  const element = word.ownerDocument.createElement("span");
  element.setAttribute(`data-caption-${name}`, "true");
  element.style.display = "inline-block";
  element.append(...parent.childNodes);
  parent.append(element);
  return element;
}

function readGroups(
  doc: Document,
  saved: CaptionOverrideDocument,
): { groups: MotionGroup[]; elements: Map<string, HTMLElement> } {
  const elements = new Map<string, HTMLElement>();
  const styles = new Map(saved.words.map((word) => [word.wordId, word]));
  const overrides = new Map(saved.animation.words.map((word) => [word.wordId, word.animation]));
  const groups = saved.animation.groups.map((group, index) => {
    const words = group.wordIds.map((id) => doc.getElementById(id));
    const element = words[0]?.closest<HTMLElement>(".caption-group");
    if (!element || words.some((word) => !word || word.closest(".caption-group") !== element))
      throw new Error("Caption animation identities changed");
    const id = `motion-group-${index}`;
    elements.set(id, element);
    return {
      id,
      start: Number(element.dataset.captionSourceStart ?? element.dataset.start),
      end: Number(element.dataset.captionSourceEnd ?? element.dataset.end),
      words: group.wordIds.map((wordId) => {
        const word = doc.getElementById(wordId);
        if (!word) throw new Error("Missing caption word");
        elements.set(wordId, word);
        return {
          id: wordId,
          start: Number(word.dataset.captionSourceStart ?? word.dataset.start),
          end: Number(word.dataset.captionSourceEnd ?? word.dataset.end),
          animation: { ...group.animation, ...overrides.get(wordId) },
          activeColor:
            styles.get(wordId)?.activeColor ?? word.dataset.captionActiveColor ?? "#ffffff",
          dimColor:
            styles.get(wordId)?.dimColor ?? word.dataset.captionDimColor ?? "rgba(255,255,255,0.3)",
        };
      }),
    };
  });
  return { groups, elements };
}

/** Install atomically after validation; update the existing local-clock timeline without a reload. */
export function applyCaptionMotion(
  doc: Document,
  win: CaptionMotionWindow,
  saved: CaptionOverrideDocument,
): boolean {
  const root = win.__timelines?.captions;
  const gsap = win.gsap;
  if (!root || !gsap || typeof root.getTweensOf !== "function") return false;
  const { groups, elements } = readGroups(doc, saved);
  const steps = planCaptionMotion(groups);
  const time = root.time(),
    duration = root.duration();
  const previous = root.__captionMotionTimeline;
  if (previous) {
    root.remove(previous);
    previous.kill();
  }
  for (const group of groups) {
    const element = elements.get(group.id)!;
    root.getTweensOf(element).forEach((tween) => tween.kill(element, "opacity"));
    for (const target of element.querySelectorAll(
      "[data-caption-motion], [data-caption-highlight]",
    )) {
      root.getTweensOf(target).forEach((tween) => tween.kill(target));
    }
  }
  const timeline = gsap.timeline({ paused: true });
  const resolve = (step: MotionStep) => {
    const element = elements.get(step.id);
    if (!element) return null;
    if (step.layer === "group") return element;
    const target = layer(element, step.layer);
    target.removeAttribute("style");
    target.style.display = "inline-block";
    return target;
  };
  // Resolve/reset each layer once, before rendering any tween.
  const targets = new Map(steps.map((step) => [`${step.layer}:${step.id}`, resolve(step)]));
  appendCaptionMotionPlan(
    timeline,
    steps,
    (step) => targets.get(`${step.layer}:${step.id}`) ?? null,
  );
  timeline.to({}, { duration }, 0);
  root.add(timeline, 0);
  timeline.paused(false);
  root.__captionMotionTimeline = timeline;
  root.time(time, true);
  return true;
}

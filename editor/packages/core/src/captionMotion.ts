import type { CaptionMotion, CaptionMotionSet } from "./captionOverrideDocument";

export const CAPTION_MOTION_PRESETS = {
  entrance: [
    "none",
    "fade",
    "slide-up",
    "slide-down",
    "slide-left",
    "slide-right",
    "pop",
    "blur-in",
  ],
  highlight: ["none", "color-change", "scale-pop"],
  exit: [
    "none",
    "fade",
    "slide-up",
    "slide-down",
    "slide-left",
    "slide-right",
    "shrink",
    "blur-out",
  ],
};
export interface MotionWord {
  id: string;
  start: number;
  end: number;
  animation: CaptionMotionSet;
  activeColor: string;
  dimColor: string;
}
export interface MotionGroup {
  id: string;
  start: number;
  end: number;
  words: MotionWord[];
}
export interface MotionStep {
  id: string;
  layer: "group" | "motion" | "highlight";
  at: number;
  from?: Record<string, string | number | boolean>;
  to: Record<string, string | number | boolean>;
}

function rank(index: number, count: number, direction: CaptionMotion["staggerDirection"]): number {
  if (direction === "end") return count - index - 1;
  if (direction !== "center") return index;
  return Array.from({ length: count }, (_, i) => i)
    .sort((a, b) => Math.abs(a - (count - 1) / 2) - Math.abs(b - (count - 1) / 2) || a - b)
    .indexOf(index);
}

function displaced(effect: CaptionMotion): Record<string, string | number> {
  const amount = 30 * effect.intensity;
  const states: Record<string, Record<string, string | number>> = {
    "slide-up": { y: amount },
    "slide-down": { y: -amount },
    "slide-left": { x: amount },
    "slide-right": { x: -amount },
    pop: { scale: 1 - 0.3 * effect.intensity },
    shrink: { scale: 1 - 0.3 * effect.intensity },
    "blur-in": { filter: `blur(${8 * effect.intensity}px)` },
    "blur-out": { filter: `blur(${8 * effect.intensity}px)` },
  };
  return { opacity: 0, ...states[effect.preset] };
}

function edgeStep(
  group: MotionGroup,
  word: MotionWord,
  index: number,
  phase: "entrance" | "exit",
): MotionStep {
  const effect = word.animation[phase];
  const span = (group.end - group.start) / 2;
  const duration = Math.min(effect.duration, span);
  const stagger = Math.min(
    effect.stagger,
    Math.max(0, span - duration) / Math.max(1, group.words.length - 1),
  );
  const order = rank(index, group.words.length, effect.staggerDirection);
  const at =
    phase === "entrance"
      ? group.start + order * stagger
      : group.end - duration - (group.words.length - order - 1) * stagger;
  const rest = { opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)" };
  if (effect.preset === "none")
    return {
      id: word.id,
      layer: "motion",
      at: phase === "entrance" ? group.start : group.end,
      to: { opacity: phase === "entrance" ? 1 : 0 },
    };
  return {
    id: word.id,
    layer: "motion",
    at,
    from: phase === "entrance" ? displaced(effect) : rest,
    to: {
      ...(phase === "entrance" ? rest : displaced(effect)),
      duration,
      ease: effect.ease,
      immediateRender: false,
    },
  };
}

function highlightSteps(group: MotionGroup, word: MotionWord, index: number): MotionStep[] {
  const effect = word.animation.highlight;
  if (!effect || effect.preset === "none") return [];
  const start = Math.max(group.start, word.start),
    end = Math.min(group.end, word.end);
  if (end <= start) return [];
  const duration = Math.min(effect.duration, (end - start) / 2);
  const offset = Math.min(
    effect.stagger * rank(index, group.words.length, effect.staggerDirection),
    Math.max(0, end - start - 2 * duration),
  );
  const from: Record<string, string | number> =
    effect.preset === "color-change" ? { color: word.dimColor } : { scale: 1 };
  const to: Record<string, string | number> =
    effect.preset === "color-change"
      ? { color: word.activeColor }
      : { scale: 1 + 0.2 * effect.intensity };
  return [
    { id: word.id, layer: "highlight", at: 0, to: from },
    {
      id: word.id,
      layer: "highlight",
      at: start + offset,
      from,
      to: { ...to, duration, ease: effect.ease, immediateRender: false },
    },
    {
      id: word.id,
      layer: "highlight",
      at: end - duration,
      from: to,
      to: { ...from, duration, ease: effect.ease, immediateRender: false },
    },
  ];
}

/** Local composition seconds. All effects are clamped inside their cue, including short words. */
export function planCaptionMotion(groups: MotionGroup[]): MotionStep[] {
  const steps: MotionStep[] = [];
  for (const group of groups) {
    if (!Number.isFinite(group.start) || !Number.isFinite(group.end) || group.end <= group.start)
      continue;
    steps.push({ id: group.id, layer: "group", at: 0, to: { opacity: 0 } });
    steps.push({ id: group.id, layer: "group", at: group.start, to: { opacity: 1 } });
    steps.push({ id: group.id, layer: "group", at: group.end, to: { opacity: 0 } });
    group.words.forEach((word, index) => {
      steps.push({
        id: word.id,
        layer: "motion",
        at: 0,
        to: { opacity: 0, x: 0, y: 0, scale: 1, filter: "blur(0px)" },
      });
      for (const phase of ["entrance", "highlight", "exit"] as const) {
        const preset = word.animation[phase]?.preset ?? "none";
        if (!CAPTION_MOTION_PRESETS[phase].includes(preset))
          throw new Error(`Unsupported caption effect: ${preset}`);
      }
      steps.push(
        edgeStep(group, word, index, "entrance"),
        ...highlightSteps(group, word, index),
        edgeStep(group, word, index, "exit"),
      );
    });
  }
  return steps.sort((a, b) => a.at - b.at);
}

export interface MotionTimeline {
  set(target: Element, vars: Record<string, unknown>, at: number): unknown;
  fromTo(
    target: Element,
    from: Record<string, unknown>,
    to: Record<string, unknown>,
    at: number,
  ): unknown;
}

/** Tween values render even when the frame adapter suppresses callbacks during a seek. */
export function appendCaptionMotionPlan(
  timeline: MotionTimeline,
  steps: MotionStep[],
  resolve: (step: MotionStep) => Element | null,
): void {
  for (const step of steps) {
    const target = resolve(step);
    if (!target) continue;
    if (step.from) timeline.fromTo(target, step.from, step.to, step.at);
    else timeline.set(target, step.to, step.at);
  }
}

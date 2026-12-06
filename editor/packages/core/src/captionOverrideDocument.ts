/** Versioned sidecar contract. Animation playback is wired separately from persistence. */
export interface CaptionMotion {
  preset: string;
  duration: number;
  ease: string;
  stagger: number;
  staggerDirection: "start" | "end" | "center" | "random";
  intensity: number;
}

export interface CaptionMotionSet {
  entrance: CaptionMotion;
  highlight: CaptionMotion | null;
  exit: CaptionMotion;
}

export interface CaptionWordOverride {
  wordId?: string;
  wordIndex?: number;
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
  activeColor?: string;
  dimColor?: string;
  opacity?: number;
  fontSize?: number;
  fontWeight?: number | string;
  fontFamily?: string;
}

export interface CaptionOverrideDocument {
  version: 1;
  source: string;
  words: CaptionWordOverride[];
  animation: {
    defaults: CaptionMotionSet;
    groups: { wordIds: string[]; animation: CaptionMotionSet }[];
    words: { wordId: string; animation: Partial<CaptionMotionSet> }[];
  };
}

const PHASE_PRESETS = {
  entrance: [
    "none",
    "fade",
    "slide-up",
    "slide-down",
    "slide-left",
    "slide-right",
    "pop",
    "slam",
    "bounce",
    "typewriter",
    "blur-in",
    "flip",
    "drop",
  ],
  highlight: [
    "none",
    "color-change",
    "scale-pop",
    "glow-pulse",
    "underline-sweep",
    "background-fill",
    "bounce",
  ],
  exit: [
    "none",
    "fade",
    "slide-up",
    "slide-down",
    "slide-left",
    "slide-right",
    "scatter",
    "drop",
    "collapse",
    "blur-out",
    "shrink",
  ],
};
const EASES = [
  "none",
  "power1.out",
  "power2.out",
  "power3.out",
  "power4.out",
  "power1.in",
  "power2.in",
  "power3.in",
  "power1.inOut",
  "power2.inOut",
  "back.out(1.7)",
  "elastic.out(1,0.3)",
  "bounce.out",
];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function keys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function identity(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 2048;
}

function choice(value: unknown, allowed: string[]): boolean {
  return typeof value === "string" && allowed.includes(value);
}

/** Fixed vocabulary; never evaluate ease/preset strings supplied by a project. */
function motion(value: unknown, phase: keyof CaptionMotionSet): value is CaptionMotion {
  if (!record(value)) return false;
  return [
    keys(value, ["preset", "duration", "ease", "stagger", "staggerDirection", "intensity"]) &&
      choice(value.preset, PHASE_PRESETS[phase]),
    finite(value.duration, 0, 2),
    finite(value.stagger, 0, 0.5),
    finite(value.intensity, 0, 1),
    choice(value.ease, EASES),
    choice(value.staggerDirection, ["start", "end", "center"]),
  ].every(Boolean);
}

function motionSet(value: unknown): value is CaptionMotionSet;
function motionSet(value: unknown, partial: true): value is Partial<CaptionMotionSet>;
function motionSet(value: unknown, partial = false): value is Partial<CaptionMotionSet> {
  if (!record(value) || !keys(value, ["entrance", "highlight", "exit"])) return false;
  return (["entrance", "highlight", "exit"] as const).every((phase) => {
    if (!Object.hasOwn(value, phase)) return partial;
    return (phase === "highlight" && value[phase] === null) || motion(value[phase], phase);
  });
}

function wordIdentity(value: Record<string, unknown>): boolean {
  if (value.wordId !== undefined && !identity(value.wordId)) return false;
  if (
    value.wordIndex !== undefined &&
    (!Number.isInteger(value.wordIndex) || !finite(value.wordIndex, 0, Number.MAX_SAFE_INTEGER))
  )
    return false;
  return identity(value.wordId) || value.wordIndex !== undefined;
}

function fontWeight(value: unknown): boolean {
  if (value === undefined || finite(value, 1, 1000)) return true;
  return (
    typeof value === "string" && /^(normal|bold|bolder|lighter|[1-9]\d{0,2}|1000)$/.test(value)
  );
}

function wordStyle(value: Record<string, unknown>): boolean {
  const numbers = ["x", "y", "scale", "rotation", "opacity", "fontSize"].every(
    (key) => value[key] === undefined || finite(value[key], -Number.MAX_VALUE, Number.MAX_VALUE),
  );
  const strings = ["activeColor", "dimColor", "fontFamily"].every(
    (key) => value[key] === undefined || typeof value[key] === "string",
  );
  return numbers && strings && fontWeight(value.fontWeight);
}

function word(value: unknown): value is CaptionWordOverride {
  if (!record(value)) return false;
  return (
    keys(value, [
      "wordId",
      "wordIndex",
      "x",
      "y",
      "scale",
      "rotation",
      "activeColor",
      "dimColor",
      "opacity",
      "fontSize",
      "fontWeight",
      "fontFamily",
    ]) &&
    wordIdentity(value) &&
    wordStyle(value)
  );
}

function group(value: unknown): value is CaptionOverrideDocument["animation"]["groups"][number] {
  return (
    record(value) &&
    keys(value, ["wordIds", "animation"]) &&
    Array.isArray(value.wordIds) &&
    value.wordIds.length > 0 &&
    value.wordIds.every(identity) &&
    new Set(value.wordIds).size === value.wordIds.length &&
    motionSet(value.animation)
  );
}

function animatedWord(
  value: unknown,
): value is CaptionOverrideDocument["animation"]["words"][number] {
  return (
    record(value) &&
    keys(value, ["wordId", "animation"]) &&
    identity(value.wordId) &&
    motionSet(value.animation, true)
  );
}

/** Legacy arrays remain readable. Reject a future/corrupt document atomically. */
export function parseCaptionOverrideDocument(
  value: unknown,
): CaptionOverrideDocument | CaptionWordOverride[] {
  if (Array.isArray(value)) {
    if (!value.every(word)) throw new Error("Invalid legacy caption overrides");
    return value;
  }
  if (
    !record(value) ||
    value.version !== 1 ||
    !identity(value.source) ||
    !keys(value, ["version", "source", "words", "animation"]) ||
    !Array.isArray(value.words) ||
    !value.words.every(word) ||
    !record(value.animation)
  ) {
    throw new Error("Unsupported or invalid caption override document");
  }
  const animation = value.animation;
  if (
    !keys(animation, ["defaults", "groups", "words"]) ||
    !motionSet(animation.defaults) ||
    !Array.isArray(animation.groups) ||
    !animation.groups.every(group) ||
    !Array.isArray(animation.words) ||
    !animation.words.every(animatedWord)
  ) {
    throw new Error("Invalid caption animation settings");
  }
  const ids = animation.groups.flatMap((entry) => entry.wordIds);
  const animatedIds = animation.words.map((entry) => entry.wordId);
  if (
    new Set(ids).size !== ids.length ||
    new Set(animatedIds).size !== animatedIds.length ||
    animatedIds.some((id) => !ids.includes(id))
  )
    throw new Error("Ambiguous caption identities");
  return {
    version: 1,
    source: value.source,
    words: value.words,
    animation: { defaults: animation.defaults, groups: animation.groups, words: animation.words },
  };
}

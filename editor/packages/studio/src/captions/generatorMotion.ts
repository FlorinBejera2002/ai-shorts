import { planCaptionMotion, type MotionGroup } from "@hyperframes/core/caption-motion";
import type { CaptionModel } from "./types";
import { buildCaptionOverrides } from "./overrides";

/** Embed the shared timing plan, with no network/runtime dependency in authored HTML. */
export function captionMotionSource(model: CaptionModel): string {
  const groups: MotionGroup[] = [];
  for (const id of model.groupOrder) {
    const group = model.groups.get(id);
    if (!group) continue;
    const words = group.segmentIds.flatMap((segmentId) => {
      const segment = model.segments.get(segmentId);
      if (!segment) return [];
      return [
        {
          id: segment.wordId ?? segment.id,
          start: segment.start,
          end: segment.end,
          animation: { ...group.animation, ...segment.animation },
          activeColor: segment.style.activeColor ?? group.style.activeColor,
          dimColor: segment.style.dimColor ?? group.style.dimColor,
        },
      ];
    });
    if (!words.length) continue;
    groups.push({
      id,
      start: Math.min(...words.map((word) => word.start)),
      end: Math.max(...words.map((word) => word.end)),
      words,
    });
  }
  const plan = JSON.stringify(planCaptionMotion(groups)).replace(/</g, "\\u003c");
  return `
  const CAPTION_ANIMATION = ${JSON.stringify(buildCaptionOverrides(model, "embedded").animation).replace(/</g, "\\u003c")};
  const motionSteps = ${plan};
  const motionTargets = new Map();
  for (const step of motionSteps) {
    const key = step.layer + ':' + step.id;
    if (motionTargets.has(key)) continue;
    let target = document.getElementById(step.id);
    if (!target) continue;
    if (step.layer !== 'group') {
      const layers = step.layer === 'highlight' ? ['motion', 'highlight'] : ['motion'];
      for (const name of layers) {
        let inner = target.querySelector(':scope > [data-caption-' + name + ']');
        if (!inner) {
          inner = document.createElement('span');
          inner.setAttribute('data-caption-' + name, 'true');
          inner.style.display = 'inline-block';
          inner.append(...target.childNodes);
          target.append(inner);
        }
        target = inner;
      }
    }
    motionTargets.set(key, target);
  }
  for (const step of motionSteps) {
    const target = motionTargets.get(step.layer + ':' + step.id);
    if (!target) continue;
    if (step.from) tl.fromTo(target, step.from, step.to, step.at);
    else tl.set(target, step.to, step.at);
  }
  tl.to({}, {duration:${model.duration}}, 0);`;
}

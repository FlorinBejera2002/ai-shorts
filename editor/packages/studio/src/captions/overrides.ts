import {
  parseCaptionOverrideDocument,
  type CaptionOverrideDocument,
  type CaptionWordOverride,
} from "@hyperframes/core/caption-overrides";
import type { CaptionModel, CaptionStyle } from "./types";

const STYLE_FIELDS = [
  "x",
  "y",
  "rotation",
  "activeColor",
  "dimColor",
  "opacity",
  "fontSize",
  "fontFamily",
] as const;

function styleOverride(style: Partial<CaptionStyle>): CaptionWordOverride {
  const entry: CaptionWordOverride = {};
  for (const key of STYLE_FIELDS) {
    const value = style[key];
    if (value !== undefined) Object.assign(entry, { [key]: value });
  }
  if (style.scaleX !== undefined) entry.scale = style.scaleX;
  if (style.fontWeight !== undefined) entry.fontWeight = style.fontWeight;
  return entry;
}

function applyStyle(
  style: Partial<CaptionStyle>,
  entry: CaptionWordOverride,
): Partial<CaptionStyle> {
  const next = { ...style };
  for (const key of STYLE_FIELDS) {
    if (entry[key] !== undefined) Object.assign(next, { [key]: entry[key] });
  }
  if (entry.fontWeight !== undefined) next.fontWeight = entry.fontWeight;
  if (entry.scale !== undefined) next.scaleX = next.scaleY = entry.scale;
  return next;
}

/** The transcript identity, not a transient group index, anchors every new record. */
export function buildCaptionOverrides(
  model: CaptionModel,
  source: string,
): CaptionOverrideDocument {
  const words: CaptionWordOverride[] = [];
  const groups: CaptionOverrideDocument["animation"]["groups"] = [];
  const animatedWords: CaptionOverrideDocument["animation"]["words"] = [];
  let wordIndex = 0;
  for (const groupId of model.groupOrder) {
    const group = model.groups.get(groupId);
    if (!group) throw new Error("Missing caption group");
    const wordIds = group.segmentIds.map((id) => {
      const segment = model.segments.get(id);
      if (!segment?.wordId) throw new Error("Caption word identity is required");
      const style = styleOverride(segment.style);
      if (Object.keys(style).length) words.push({ ...style, wordId: segment.wordId, wordIndex });
      if (Object.keys(segment.animation).length)
        animatedWords.push({ wordId: segment.wordId, animation: segment.animation });
      wordIndex++;
      return segment.wordId;
    });
    groups.push({ wordIds, animation: group.animation });
  }
  const document: CaptionOverrideDocument = {
    version: 1,
    source,
    words,
    animation: { defaults: model.defaultAnimation, groups, words: animatedWords },
  };
  // Validate on write too: invalid in-memory values must not destroy a good file.
  parseCaptionOverrideDocument(document);
  return document;
}

function indexWords(model: CaptionModel) {
  const ids = model.groupOrder.flatMap((id) => model.groups.get(id)?.segmentIds ?? []);
  const byWordId = new Map<string, string>();
  for (const id of ids) {
    const wordId = model.segments.get(id)?.wordId;
    if (!wordId) continue;
    if (byWordId.has(wordId)) throw new Error("Ambiguous caption word identity");
    byWordId.set(wordId, id);
  }
  return { ids, byWordId };
}

function restoreStyles(model: CaptionModel, entries: CaptionWordOverride[]) {
  const { ids, byWordId } = indexWords(model);
  const segments = new Map(model.segments);
  for (const entry of entries) {
    // An explicit ID that disappeared must never fall back onto a different word.
    const id = entry.wordId ? byWordId.get(entry.wordId) : ids[entry.wordIndex ?? -1];
    const segment = id ? segments.get(id) : undefined;
    if (segment) segments.set(segment.id, { ...segment, style: applyStyle(segment.style, entry) });
  }
  return { segments, byWordId };
}

function restoreGroups(model: CaptionModel, document: CaptionOverrideDocument) {
  const groups = new Map(model.groups);
  const byMembership = new Map(
    [...groups.values()].map((group) => [
      JSON.stringify(group.segmentIds.map((id) => model.segments.get(id)?.wordId)),
      group,
    ]),
  );
  if (document.animation.groups.length !== groups.size)
    throw new Error("Caption grouping has changed");
  for (const saved of document.animation.groups) {
    const group = byMembership.get(JSON.stringify(saved.wordIds));
    if (!group) throw new Error("Caption grouping has changed");
    groups.set(group.id, { ...group, animation: saved.animation });
  }
  return groups;
}

/** Pure restoration; callers decide whether their model/read is still current. */
export function applyCaptionOverrides(
  model: CaptionModel,
  source: string,
  value: unknown,
): CaptionModel {
  const document = parseCaptionOverrideDocument(value);
  const entries = Array.isArray(document) ? document : document.words;
  const { segments, byWordId } = restoreStyles(model, entries);
  if (Array.isArray(document)) return { ...model, segments };
  if (document.source !== source)
    throw new Error("Caption overrides belong to another composition");
  const groups = restoreGroups(model, document);
  for (const saved of document.animation.words) {
    const id = byWordId.get(saved.wordId);
    const segment = id ? segments.get(id) : undefined;
    if (!segment) throw new Error("Caption transcript has changed");
    segments.set(segment.id, { ...segment, animation: saved.animation });
  }
  return { ...model, segments, groups, defaultAnimation: document.animation.defaults };
}

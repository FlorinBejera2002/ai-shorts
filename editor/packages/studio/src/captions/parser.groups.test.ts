// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { parseCaptionComposition } from "./parser";
import { applyCaptionOverrides, buildCaptionOverrides } from "./overrides";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("authored caption grouping", () => {
  it.each([
    [5, 2],
    [2, 1, 4],
    [1, 6],
  ])("preserves uneven group membership %j", (...sizes) => {
    const words = Array.from({ length: 7 }, (_, index) => ({
      id: `w${index}`,
      text: `word${index}`,
      start: index,
      end: index + 0.9,
    }));
    let offset = 0;
    document.body.innerHTML = sizes
      .map(
        (size) =>
          `<div class="caption-group">${words
            .slice(offset, (offset += size))
            .map((word) => `<span class="word" id="${word.id}">${word.text}</span>`)
            .join("")}</div>`,
      )
      .join("");
    const source = `const TRANSCRIPT = ${JSON.stringify(words)};`;
    const parse = () => parseCaptionComposition(document, window, source, 640, 360, 7);
    const model = parse();
    if (!model) throw new Error("Missing caption model");
    expect(model.groupOrder.map((id) => model.groups.get(id)?.segmentIds.length)).toEqual(sizes);
    const saved = buildCaptionOverrides(model, "captions.html");
    const fresh = parse();
    if (!fresh) throw new Error("Missing reopened caption model");
    expect(
      buildCaptionOverrides(applyCaptionOverrides(fresh, "captions.html", saved), "captions.html"),
    ).toEqual(saved);
    for (const group of model.groups.values())
      group.segmentIds.forEach((id, index) =>
        expect(model.segments.get(id)?.groupIndex).toBe(index),
      );
  });
});

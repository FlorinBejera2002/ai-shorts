import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveDroppedVideoAudio } from "./droppedVideoAudio";

afterEach(() => vi.unstubAllGlobals());

describe("video audio metadata", () => {
  it.each([true, false])(
    "returns the probed capability %s from the owned asset endpoint",
    async (hasAudio) => {
      const fetch = vi.fn(async () => Response.json({ metadata: { hasAudio } }));
      vi.stubGlobal("fetch", fetch);
      await expect(resolveDroppedVideoAudio("project", "assets/a video.mp4")).resolves.toBe(
        hasAudio,
      );
      expect(fetch).toHaveBeenCalledWith(
        "/api/projects/project/media/metadata?path=assets%2Fa%20video.mp4",
        { signal: expect.any(AbortSignal) },
      );
    },
  );

  it.each([null, {}, { metadata: null }, { metadata: {} }, { metadata: { hasAudio: "false" } }])(
    "refuses incomplete metadata instead of treating it as silent video: %j",
    async (body) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json(body)),
      );
      await expect(resolveDroppedVideoAudio("project", "clip.mp4")).rejects.toThrow("audio");
    },
  );

  it("reports a failed request and permits a later retry", async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValueOnce(Response.json({ metadata: { hasAudio: true } }));
    vi.stubGlobal("fetch", fetch);
    await expect(resolveDroppedVideoAudio("project", "clip.mp4")).rejects.toThrow("Try inserting");
    await expect(resolveDroppedVideoAudio("project", "clip.mp4")).resolves.toBe(true);
  });

  it("does not accept metadata from an unsuccessful response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ metadata: { hasAudio: false } }, { status: 503 })),
    );
    await expect(resolveDroppedVideoAudio("project", "clip.mp4")).rejects.toThrow("audio");
  });
});

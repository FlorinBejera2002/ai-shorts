// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCaptionSync } from "./useCaptionSync";
import { useCaptionStore } from "../store";
import { buildCaptionModel } from "../parser";
import { buildCaptionOverrides } from "../overrides";
import { studioFileContentVersion } from "../../utils/studioFileVersion";

vi.mock("../../telemetry/client", () => ({ trackEvent: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const cleanups: (() => Promise<void>)[] = [];
const model = () =>
  buildCaptionModel([{ id: "stable", text: "Bună", start: 0, end: 1 }], {
    width: 640,
    height: 360,
    duration: 1,
  });

async function mount() {
  let handle: ReturnType<typeof useCaptionSync> | undefined;
  function Probe({ projectId }: { projectId: string }) {
    handle = useCaptionSync(projectId);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe projectId="project" />));
  useCaptionStore.getState().setModel(model());
  useCaptionStore.getState().setSourceFilePath("captions.html");
  useCaptionStore.getState().setEditMode(true);
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await act(async () => root.unmount());
  };
  cleanups.push(close);
  if (!handle) throw new Error("Missing hook");
  return {
    handle,
    close,
    switchProject: async () => {
      await act(async () => root.render(<Probe projectId="other" />));
    },
  };
}

afterEach(async () => {
  useCaptionStore.getState().reset();
  for (const cleanup of cleanups.splice(0)) await cleanup();
  vi.unstubAllGlobals();
});

describe("caption persistence races", () => {
  it("does not report an old load error into a newly mounted editor", async () => {
    let resolve: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    const old = await mount();
    const loading = old.handle.loadOverrides();
    await old.close();
    useCaptionStore.getState().reset();
    await mount();
    resolve(Response.json({ content: "invalid" }));
    await loading;
    expect(useCaptionStore.getState().syncError).toBeNull();
  });
  it("loads legacy edits, saves animation, and persists undo/redo with sequential versions", async () => {
    let content = JSON.stringify([{ wordId: "stable", x: 27 }]);
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const version = await studioFileContentVersion(content);
      if (init?.method !== "PUT") return Response.json({ content }, { headers: { ETag: version } });
      expect(new Headers(init.headers).get("If-Match")).toBe(version);
      content = String(init.body);
      return Response.json(
        { ok: true },
        { headers: { ETag: await studioFileContentVersion(content) } },
      );
    });
    vi.stubGlobal("fetch", fetcher);
    const { handle } = await mount();
    await handle.loadOverrides();
    expect(useCaptionStore.getState().model?.segments.get("segment-0")?.style.x).toBe(27);
    useCaptionStore.getState().updateGroupAnimation("group-0", "exit", { duration: 0.8 });
    await handle.flush();
    const saved = content;
    expect(JSON.parse(content).animation.groups[0].animation.exit.duration).toBe(0.8);
    useCaptionStore.getState().undo();
    await handle.flush();
    expect(JSON.parse(content).animation.groups[0].animation.exit.duration).toBe(0.2);
    useCaptionStore.getState().redo();
    await handle.flush();
    expect(content).toBe(saved);
    useCaptionStore.getState().reset();
    const reopened = await mount();
    await reopened.handle.loadOverrides();
    expect(buildCaptionOverrides(useCaptionStore.getState().model!, "captions.html")).toEqual(
      JSON.parse(saved),
    );
  });

  it("never applies a delayed read over a newer model edit", async () => {
    let resolve: (response: Response) => void = () => {};
    const fetcher = vi.fn(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    vi.stubGlobal("fetch", fetcher);
    const { handle } = await mount();
    const loading = handle.loadOverrides();
    useCaptionStore.getState().updateGroupAnimation("group-0", "entrance", { duration: 0.9 });
    const edited = useCaptionStore.getState().model;
    resolve(Response.json({ content: "[]" }));
    await loading;
    expect(useCaptionStore.getState().model).toBe(edited);
    expect(useCaptionStore.getState().syncError).toContain("protected");
    await expect(handle.flush()).rejects.toThrow("couldn't be saved");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("ignores a delayed response after switching projects", async () => {
    let resolve: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    );
    const mounted = await mount();
    const loading = mounted.handle.loadOverrides();
    await mounted.switchProject();
    const current = useCaptionStore.getState().model;
    resolve(Response.json({ content: JSON.stringify([{ wordId: "stable", x: 999 }]) }));
    await loading;
    expect(useCaptionStore.getState().model).toBe(current);
    expect(useCaptionStore.getState().syncError).toBeNull();
  });

  it.each(["{broken", JSON.stringify({ version: 99 }), "null"])(
    "protects an unreadable existing file: %s",
    async (content) => {
      const fetcher = vi.fn().mockResolvedValue(Response.json({ content }));
      vi.stubGlobal("fetch", fetcher);
      const { handle } = await mount();
      await handle.loadOverrides();
      useCaptionStore.getState().updateGroupAnimation("group-0", "exit", { duration: 0.5 });
      await expect(handle.flush()).rejects.toThrow("couldn't be saved");
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it("drains a newer animation edit that arrives while a save is in flight", async () => {
    let resolve: (response: Response) => void = () => {};
    const bodies: string[] = [];
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return new Response(null, { status: 404 });
      bodies.push(String(init.body));
      if (bodies.length === 1)
        return new Promise<Response>((done) => {
          resolve = done;
        });
      expect(new Headers(init.headers).get("If-Match")).toBe(
        await studioFileContentVersion(bodies[0]),
      );
      return Response.json({ ok: true });
    });
    vi.stubGlobal("fetch", fetcher);
    const { handle } = await mount();
    await handle.loadOverrides();
    useCaptionStore.getState().updateGroupAnimation("group-0", "entrance", { duration: 0.6 });
    const saving = handle.flush();
    await vi.waitFor(() => expect(bodies).toHaveLength(1));
    useCaptionStore.getState().updateGroupAnimation("group-0", "entrance", { duration: 0.95 });
    resolve(Response.json({ ok: true }));
    await saving;
    expect(bodies).toHaveLength(2);
    expect(JSON.parse(bodies[1]).animation.groups[0].animation.entrance.duration).toBe(0.95);
    expect(useCaptionStore.getState().syncError).toBeNull();
  });
});

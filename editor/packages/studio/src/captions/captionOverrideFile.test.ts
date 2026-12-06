import { afterEach, describe, expect, it, vi } from "vitest";
import { CaptionOverrideFile } from "./captionOverrideFile";
import { studioFileContentVersion } from "../utils/studioFileVersion";

afterEach(() => vi.unstubAllGlobals());

/** Small conditional HTTP fixture using exactly the file API's preconditions. */
function server(initial: string | null = null) {
  let content = initial;
  const requests: { method: string; headers: Headers; body?: string }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    requests.push({ method, headers, body });
    if (method === "GET")
      return content === null
        ? new Response(null, { status: 404 })
        : Response.json(
            { content },
            { headers: { ETag: await studioFileContentVersion(content) } },
          );
    const currentVersion = content === null ? null : await studioFileContentVersion(content);
    if (
      !(headers.get("If-None-Match") === "*" && content === null) &&
      headers.get("If-Match") !== currentVersion
    )
      return new Response(null, { status: 409 });
    content = body ?? "";
    return Response.json(
      { ok: true },
      { headers: { ETag: await studioFileContentVersion(content) } },
    );
  });
  return { requests, content: () => content };
}

describe("caption conditional file writes", () => {
  it("creates once with If-None-Match, then chains the returned versions and echo tokens", async () => {
    const api = server();
    const file = new CaptionOverrideFile("project");
    expect(await file.read()).toBeNull();
    file.acceptRead();
    await file.write("first");
    await file.write("second");
    expect(api.requests[1].headers.get("If-None-Match")).toBe("*");
    expect(api.requests[2].headers.get("If-Match")).toBe(await studioFileContentVersion("first"));
    expect(api.requests[1].headers.get("X-Hyperframes-Write-Token")).toBeTruthy();
    expect(api.content()).toBe("second");
  });

  it("does not overwrite a newer tab, even on retry after conflict", async () => {
    const api = server("original");
    const first = new CaptionOverrideFile("project");
    const stale = new CaptionOverrideFile("project");
    await first.read();
    first.acceptRead();
    await stale.read();
    stale.acceptRead();
    await first.write("newer");
    await expect(stale.write("older")).rejects.toThrow("409");
    await expect(stale.write("older retry")).rejects.toThrow("409");
    expect(api.content()).toBe("newer");
  });

  it("does not replace another tab's file created after both saw a missing file", async () => {
    const api = server();
    const first = new CaptionOverrideFile("project");
    const second = new CaptionOverrideFile("project");
    await first.read();
    first.acceptRead();
    await second.read();
    second.acceptRead();
    await first.write("winner");
    await expect(second.write("loser")).rejects.toThrow("409");
    expect(api.content()).toBe("winner");
  });

  it("requires a successful, accepted read before any write", async () => {
    const api = server("existing");
    const file = new CaptionOverrideFile("project");
    await expect(file.write("blind")).rejects.toThrow("Load");
    await file.read();
    await expect(file.write("corrupt read not accepted")).rejects.toThrow("Load");
    expect(api.requests.every((request) => request.method === "GET")).toBe(true);
  });

  it("derives strong versions if an intermediary omits ETag", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ content: "previous" }))
      .mockResolvedValueOnce(Response.json({ ok: true }))
      .mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetcher);
    const file = new CaptionOverrideFile("project");
    await file.read();
    file.acceptRead();
    await file.write("next");
    await file.write("last");
    expect(new Headers(fetcher.mock.calls[1][1].headers).get("If-Match")).toBe(
      await studioFileContentVersion("previous"),
    );
    expect(new Headers(fetcher.mock.calls[2][1].headers).get("If-Match")).toBe(
      await studioFileContentVersion("next"),
    );
  });

  it.each([500, 401, 403])("does not treat HTTP %i as an absent file", async (status) => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status }));
    vi.stubGlobal("fetch", fetcher);
    const file = new CaptionOverrideFile("project");
    await expect(file.read()).rejects.toThrow(String(status));
    file.acceptRead();
    await expect(file.write("replacement")).rejects.toThrow("Load");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

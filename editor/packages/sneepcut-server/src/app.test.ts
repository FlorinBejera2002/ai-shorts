import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { Hono } from "hono";
import { mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app";
import { ProjectStore } from "./store";

const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
describe("SneepCut isolated editor host", () => {
  let root: string;
  let store: ProjectStore;
  let now = 1000;
  let revoked = false;
  let revokedBearer: string | null = null;
  let role = "member";
  let deleting = false;
  let apiCreations = 0;
  let apiGeneration = 0;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "sneepcut-editor-test-"));
    store = new ProjectStore(join(root, "projects"));
    now = 1000;
    revoked = false;
    revokedBearer = null;
    role = "member";
    deleting = false;
    apiCreations = 0;
    apiGeneration = 0;
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });
  function application(editorOrigin = "http://localhost", additionalAppOrigins: string[] = []) {
    return createApp({
      appOrigin: "https://app.sneepcut.test",
      additionalAppOrigins,
      editorOrigin,
      authBaseUrl: "https://api.sneepcut.test",
      store,
      studioApiGeneration: () => apiGeneration,
      now: () => now,
      fetchAuth: async (input, init) => {
        expect(String(input)).toBe("https://api.sneepcut.test/v1/auth/me");
        const authorization = new Headers(init?.headers).get("Authorization");
        if (
          revoked ||
          authorization === revokedBearer ||
          !["Bearer alice", "Bearer alice-renewed", "Bearer bob"].includes(authorization ?? "")
        )
          return new Response(null, { status: 401 });
        return Response.json({
          user: {
            id: authorization === "Bearer bob" ? bob : alice,
            access_role: role,
            deletion_pending: deleting,
            name: "Test",
          },
        });
      },
      createStudioApiForUser: async (user) => {
        apiCreations++;
        await Promise.resolve();
        return new Hono().get("/projects", async (c) =>
          c.json({ projects: (await store.list(user.id)).map(({ id, title }) => ({ id, title })) }),
        );
      },
    });
  }
  const memberHeaders = { Authorization: "Bearer alice", Origin: "https://app.sneepcut.test" };
  async function cookie(app: ReturnType<typeof createApp>) {
    const response = await app.request("/sneepcut/session", {
      method: "POST",
      headers: memberHeaders,
    });
    expect(response.status).toBe(200);
    const value = response.headers.get("set-cookie") ?? "";
    expect(value).toContain("HttpOnly");
    expect(value).not.toContain("Secure");
    expect(value).toContain("SameSite=Strict");
    expect(value).not.toContain("alice");
    return value.split(";")[0];
  }
  it("requires authentication and rejects readonly/deleting accounts", async () => {
    const app = application();
    expect((await app.request("/health")).status).toBe(200);
    expect((await app.request("/api/projects")).status).toBe(401);
    role = "viewer";
    expect((await app.request("/sneepcut/me", { headers: memberHeaders })).status).toBe(401);
    role = "member";
    deleting = true;
    expect((await app.request("/sneepcut/me", { headers: memberHeaders })).status).toBe(401);
  });
  it("rejects DNS rebinding and sets secure cookies for public hosts", async () => {
    const app = application("https://editor.sneepcut.test");
    expect(
      (await app.request("https://attacker.test/sneepcut/me", { headers: memberHeaders })).status,
    ).toBe(403);
    const response = await app.request("https://editor.sneepcut.test/sneepcut/session", {
      method: "POST",
      headers: memberHeaders,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Secure");
  });
  it("expires, revokes and logs out cookie sessions", async () => {
    const app = application();
    const first = await cookie(app);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: first } })).status).toBe(200);
    now += 900001;
    expect((await app.request("/sneepcut/me", { headers: { Cookie: first } })).status).toBe(401);
    const second = await cookie(app);
    revoked = true;
    expect((await app.request("/sneepcut/me", { headers: { Cookie: second } })).status).toBe(401);
    revoked = false;
    const third = await cookie(app);
    expect(
      (
        await app.request("/sneepcut/session", {
          method: "DELETE",
          headers: { Cookie: third, Origin: memberHeaders.Origin },
        })
      ).status,
    ).toBe(200);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: third } })).status).toBe(401);
  });
  it("extends the same-account cookie through the renewed lifetime for in-flight requests", async () => {
    const app = application();
    const previous = await cookie(app);
    now += 870000;
    const renewed = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { ...memberHeaders, Cookie: previous },
    });
    const current = renewed.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(current).toBe(previous);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: previous } })).status).toBe(200);
    now += 60001;
    expect((await app.request("/sneepcut/me", { headers: { Cookie: previous } })).status).toBe(200);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: current } })).status).toBe(200);
    now += 840000;
    expect((await app.request("/sneepcut/me", { headers: { Cookie: current } })).status).toBe(401);
  });
  it("rotates the cookie when an expired session or another app origin establishes a session", async () => {
    const app = application("http://localhost", ["https://www.sneepcut.test"]);
    const original = await cookie(app);
    const changedOrigin = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { ...memberHeaders, Cookie: original, Origin: "https://www.sneepcut.test" },
    });
    const changed = changedOrigin.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(changed).not.toBe(original);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: original } })).status).toBe(401);
    expect(
      (await (await app.request("/sneepcut/session-info", { headers: { Cookie: changed } })).json()).appOrigin,
    ).toBe("https://www.sneepcut.test");
    now += 900001;
    const expired = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { ...memberHeaders, Cookie: changed, Origin: "https://www.sneepcut.test" },
    });
    const replacement = expired.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(replacement).not.toBe(changed);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: changed } })).status).toBe(401);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: replacement } })).status).toBe(200);
  });
  it("ends the previous session at once when another account signs in", async () => {
    const app = application();
    const previous = await cookie(app);
    await app.request("/sneepcut/session", {
      method: "POST",
      headers: { Authorization: "Bearer bob", Origin: memberHeaders.Origin, Cookie: previous },
    });
    expect((await app.request("/sneepcut/me", { headers: { Cookie: previous } })).status).toBe(401);
  });
  it("same-account renewal preserves in-flight cookies, refreshes credentials and isolates account changes", async () => {
    const app = application();
    const original = await cookie(app);
    const renewed = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { ...memberHeaders, Cookie: original, Authorization: "Bearer alice-renewed" },
    });
    expect(renewed.status).toBe(200);
    expect(renewed.headers.get("set-cookie")?.split(";")[0]).toBe(original);
    revokedBearer = "Bearer alice";
    expect((await app.request("/api/projects", { headers: { Cookie: original } })).status).toBe(
      200,
    );
    const switched = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { ...memberHeaders, Cookie: original, Authorization: "Bearer bob" },
    });
    expect(switched.status).toBe(200);
    const next = switched.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect(next).not.toBe(original);
    expect((await app.request("/sneepcut/me", { headers: { Cookie: original } })).status).toBe(401);
    expect(
      (await (await app.request("/sneepcut/me", { headers: { Cookie: next } })).json()).user.id,
    ).toBe(bob);
    revoked = true;
    expect((await app.request("/api/projects", { headers: { Cookie: next } })).status).toBe(401);
  });
  it("binds session renewal to the authenticated owner and exact originating app", async () => {
    const app = application("http://localhost", ["https://www.sneepcut.test"]);
    expect((await app.request("/sneepcut/session-info")).status).toBe(401);
    const established = await app.request("/sneepcut/session", {
      method: "POST",
      headers: { Authorization: "Bearer alice", Origin: "https://www.sneepcut.test" },
    });
    const session = established.headers.get("set-cookie")?.split(";")[0] ?? "";
    const info = await app.request("/sneepcut/session-info", { headers: { Cookie: session } });
    expect(await info.json()).toEqual({ userId: alice, appOrigin: "https://www.sneepcut.test" });
    expect(info.headers.get("Cache-Control")).toBe("no-store");
    revoked = true;
    expect(
      (await app.request("/sneepcut/session-info", { headers: { Cookie: session } })).status,
    ).toBe(401);
  });
  it("recovers full navigation after expiry while API requests still reject expired credentials", async () => {
    const app = application();
    const session = await cookie(app);
    now += 900001;
    const navigation = await app.request("/", {
      headers: { Cookie: session, Accept: "text/html" },
    });
    expect(navigation.status).toBe(200);
    expect(navigation.headers.get("Content-Type")).toContain("text/html");
    expect(await navigation.text()).toContain("https://app.sneepcut.test/dashboard/studio");
    expect(
      (await app.request("/api/projects", { headers: { Cookie: session, Accept: "text/html" } }))
        .status,
    ).toBe(401);
    expect((await app.request("/", { headers: { Cookie: session } })).status).toBe(401);
  });
  it("rejects cross-site and origin-less cookie mutations", async () => {
    const app = application();
    const session = await cookie(app);
    for (const origin of [undefined, "https://evil.test", "null"]) {
      const headers = new Headers({ Cookie: session });
      if (origin) headers.set("Origin", origin);
      expect(
        (
          await app.request("/sneepcut/projects", {
            method: "POST",
            headers,
            body: JSON.stringify({ title: "bad" }),
          })
        ).status,
      ).toBe(403);
    }
    const preflight = await app.request("/api/projects", {
      method: "OPTIONS",
      headers: { Origin: "https://evil.test" },
    });
    expect(preflight.status).toBe(403);
    expect(preflight.headers.get("access-control-allow-origin")).toBeNull();
  });
  it("accepts only explicitly configured additional app origins for CORS and cookie mutations", async () => {
    const app = application("http://localhost", ["https://www.sneepcut.test/path"]);
    const session = await cookie(app);
    const allowed = "https://www.sneepcut.test";
    const preflight = await app.request("/sneepcut/projects", {
      method: "OPTIONS",
      headers: { Origin: allowed },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe(allowed);
    const created = await app.request("/sneepcut/projects", {
      method: "POST",
      headers: { Cookie: session, Origin: allowed, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Additional origin" }),
    });
    expect(created.status).toBe(201);
    expect(created.headers.get("access-control-allow-origin")).toBe(allowed);
    for (const origin of [
      "https://www.sneepcut.test.evil.test",
      "http://www.sneepcut.test",
      "null",
    ]) {
      const rejected = await app.request("/sneepcut/projects", {
        method: "POST",
        headers: { Cookie: session, Origin: origin },
        body: JSON.stringify({ title: "Rejected" }),
      });
      expect(rejected.status).toBe(403);
      expect(rejected.headers.get("access-control-allow-origin")).toBeNull();
    }
  });
  it("rejects opaque additional app origin configuration", () => {
    expect(() => application("http://localhost", ["data:text/plain,example"])).toThrow();
  });
  it("persists isolated owned projects without leaking server paths", async () => {
    const app = application();
    const created = await app.request("/sneepcut/projects", {
      method: "POST",
      headers: memberHeaders,
      body: JSON.stringify({ title: "My video" }),
    });
    expect(created.status).toBe(201);
    const result = await created.json();
    expect(result.project.title).toBe("My video");
    expect(result.project.dir).toBeUndefined();
    expect(await store.resolve(bob, result.project.id)).toBeNull();
    expect(
      await new ProjectStore(join(root, "projects")).resolve(alice, result.project.id),
    ).not.toBeNull();
    const listing = await app.request("/api/projects", {
      headers: { Authorization: "Bearer bob" },
    });
    expect(await listing.json()).toEqual({ projects: [] });
  });
  it("rejects path traversal and symlink project boundaries", async () => {
    await expect(store.list("../outside")).rejects.toThrow("Invalid identifier");
    expect(await store.resolve(alice, "../../outside")).toBeNull();
    const owned = await store.create(alice, "Owned");
    const otherHome = await store.userHome(bob);
    await symlink(owned.dir, join(otherHome, owned.id), "junction");
    expect(await store.resolve(bob, owned.id)).toBeNull();
  });
  it("shares one API instance across simultaneous requests", async () => {
    const app = application();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => app.request("/api/projects", { headers: memberHeaders })),
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(apiCreations).toBe(1);
    apiGeneration++;
    expect((await app.request("/api/projects", { headers: memberHeaders })).status).toBe(200);
    expect(apiCreations).toBe(2);
  });
});

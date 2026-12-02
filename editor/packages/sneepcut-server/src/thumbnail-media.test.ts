import { expect, test } from "bun:test";
import {
  thumbnailMediaChunkBytes,
  thumbnailRequestHeaders,
  thumbnailResponseBody,
} from "./thumbnail-media";

test("large media ranges retain seek offsets while bounding DevTools messages", () => {
  for (const [input, expected] of [
    ["bytes=0-", "bytes=0-4194303"],
    ["bytes=100000000-", "bytes=100000000-104194303"],
    ["bytes=100-199", "bytes=100-199"],
    ["bytes=100-99999999", "bytes=100-4194403"],
    ["bytes=-99999999", "bytes=-4194304"],
    ["bytes=-10", "bytes=-10"],
  ]) {
    const headers = thumbnailRequestHeaders("media", { Range: input, "If-Range": "revision" });
    expect(headers.get("range")).toBe(expected);
    expect(headers.get("if-range")).toBe("revision");
  }
  expect(thumbnailRequestHeaders("media", {}).get("range")).toBe("bytes=0-4194303");
  expect(thumbnailRequestHeaders("script", {}).has("range")).toBe(false);
  expect(thumbnailRequestHeaders("media", { Range: "bytes=200-100" }).get("range")).toBe(
    "bytes=200-100",
  );
});

test("media response guard cancels an oversized stream instead of filling the DevTools pipe", async () => {
  let cancelled = false;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(thumbnailMediaChunkBytes));
      },
      cancel() {
        cancelled = true;
      },
    }),
  );
  await expect(thumbnailResponseBody(response, true)).rejects.toThrow("range was not honored");
  expect(cancelled).toBe(true);
  expect(await thumbnailResponseBody(new Response("video"), true)).toEqual(Buffer.from("video"));
});

export const thumbnailMediaChunkBytes = 4 * 1024 ** 2;

/** Keep video responses small enough for Chromium's DevTools interception pipe. */
export function thumbnailRequestHeaders(
  resourceType: string,
  original: Record<string, string>,
): Headers {
  const headers = new Headers(original);
  if (resourceType !== "media") return headers;
  const range = headers.get("range");
  if (!range) {
    headers.set("range", `bytes=0-${thumbnailMediaChunkBytes - 1}`);
    return headers;
  }
  const suffix = /^bytes=-(\d+)$/.exec(range);
  if (suffix && Number.isSafeInteger(Number(suffix[1])) && Number(suffix[1]) > 0) {
    headers.set("range", `bytes=-${Math.min(Number(suffix[1]), thumbnailMediaChunkBytes)}`);
    return headers;
  }
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return headers;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start + thumbnailMediaChunkBytes - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return headers;
  headers.set("range", `bytes=${start}-${Math.min(end, start + thumbnailMediaChunkBytes - 1)}`);
  return headers;
}

/** Fail safely if the local preview route ever ignores the bounded range. */
export async function thumbnailResponseBody(response: Response, media: boolean): Promise<Buffer> {
  if (!media) return Buffer.from(await response.arrayBuffer());
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) return Buffer.concat(chunks, bytes);
      bytes += chunk.value.byteLength;
      if (bytes > thumbnailMediaChunkBytes)
        throw new Error("Thumbnail media range was not honored");
      chunks.push(chunk.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

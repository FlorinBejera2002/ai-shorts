import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseHTML } from "linkedom";

/** Blurring every frame in the browser doubles the render time of a fitted picture. */
const SHRINK = 10;
/** Joins may show a little more of the source than its clip on the timeline. */
const HANDLE_SECONDS = 1.5;
/** Preparation shares the export's time limit; the browser blurs whatever is not ready by then. */
const PREPARATION_LIMIT_MS = 150_000;
const FILL_TAG = /<video\b[^>]*\bcanonical-fill\b[^>]*>/;
const FILL_FILTER = /filter:\s*blur\(([\d.]+)px\) brightness\(([\d.]+)\);?/;

type Run = (command: string[], timeout: number) => Promise<{ ok: boolean; output: string }>;

export async function run(command: string[], timeout: number) {
  const child = Bun.spawn(command, {
    stdout: "pipe",
    stderr: "ignore",
    timeout,
    killSignal: "SIGKILL",
  });
  const output = await new Response(child.stdout).text();
  return { ok: (await child.exited) === 0, output };
}

const attribute = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
const withAttribute = (tag: string, name: string, value: string | number) =>
  tag.replace(new RegExp(` ${name}="[^"]*"`), () => ` ${name}="${value}"`);

/** The part of a scene's own clock that the timeline plays, over all its clips. */
function playedWindow(hosts: Element[]) {
  let from = Infinity;
  let to = 0;
  for (const host of hosts) {
    const start = Number(host.getAttribute("data-playback-start") ?? 0);
    const rate = Number(host.getAttribute("data-playback-rate") ?? 1);
    const duration = Number(host.getAttribute("data-duration"));
    if (![start, rate, duration].every(Number.isFinite) || rate <= 0 || duration <= 0) return;
    from = Math.min(from, start);
    to = Math.max(to, start + duration * rate);
  }
  return to > from
    ? { from: Math.max(0, from - HANDLE_SECONDS), to: to + HANDLE_SECONDS }
    : undefined;
}

/**
 * Replaces the blurred background videos of a disposable render copy with small
 * clips that are already blurred. The saved project keeps its editable styles;
 * a background that cannot be prepared is blurred by the browser as before.
 */
export async function prepareBlurFills(
  projectDir: string,
  execute: Run = run,
  limit = PREPARATION_LIMIT_MS,
): Promise<number> {
  const index = parseHTML(await readFile(join(projectDir, "index.html"), "utf8")).document;
  const frame = index.querySelector("[data-composition-id][data-width][data-height]");
  const width = Number(frame?.getAttribute("data-width"));
  const height = Number(frame?.getAttribute("data-height"));
  if (!(width > 0) || !(height > 0)) return 0;
  const even = (value: number) => Math.max(2, Math.round(value / SHRINK / 2) * 2);
  let prepared = 0;
  const deadline = Date.now() + limit;
  const remaining = () => Math.max(1, deadline - Date.now());
  for (const name of await readdir(projectDir)) {
    if (Date.now() >= deadline) break;
    if (!/^source-scene-\d+\.html$/.test(name)) continue;
    const path = join(projectDir, name);
    const html = await readFile(path, "utf8");
    const tag = FILL_TAG.exec(html)?.[0];
    const filter = tag && FILL_FILTER.exec(tag);
    const source = tag && attribute(tag, "src");
    if (!tag || !filter || !source || !/^assets\/[\w./-]+$/.test(source) || source.includes(".."))
      continue;
    if (attribute(tag, "data-start") !== "0" || attribute(tag, "data-media-start") !== "0")
      continue;
    const played = playedWindow([...index.querySelectorAll(`[data-composition-src="${name}"]`)]);
    if (!played) continue;
    const input = join(projectDir, source);
    const probe = await execute(
      [
        "/usr/bin/ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=color_transfer",
        "-of",
        "csv=p=0",
        input,
      ],
      remaining(),
    );
    // HDR pictures need the renderer's own tone mapping.
    if (!probe.ok || /smpte2084|arib-std-b67/.test(probe.output)) continue;
    const total = Number(attribute(tag, "data-duration"));
    const duration = Math.min(played.to, total) - played.from;
    if (!(duration > 0)) continue;
    const small = `assets/blur-${name.replace(".html", ".mp4")}`;
    const [w, h] = [even(width), even(height)];
    const level = Number(filter[2]);
    const area = attribute(tag, "data-fill-crop")?.split(" ").map(Number);
    if (area && (area.length !== 4 || !area.every(Number.isFinite))) continue;
    const crop = area ? `crop=iw*${area[2]}:ih*${area[3]}:iw*${area[0]}:ih*${area[1]},` : "";
    const result = await execute(
      [
        "/usr/bin/ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-ss",
        String(played.from),
        "-i",
        input,
        "-t",
        String(duration),
        "-an",
        "-vf",
        `${crop}scale=${w}:${h}:force_original_aspect_ratio=increase:flags=area,crop=${w}:${h},gblur=sigma=${Number(filter[1]) / SHRINK},colorlevels=romax=${level}:gomax=${level}:bomax=${level},format=yuv420p`,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "8",
        join(projectDir, small),
      ],
      remaining(),
    );
    if (!result.ok) continue;
    let replaced = tag.replace(FILL_FILTER, "");
    if (area) replaced = withAttribute(replaced, "style", "object-fit:cover;transform:scale(1.12)");
    for (const [key, value] of Object.entries({
      src: small,
      "data-start": played.from,
      "data-duration": duration,
      "data-source-duration": duration,
    }))
      replaced = withAttribute(replaced, key, value);
    await writeFile(
      path,
      html.replace(tag, () => replaced),
    );
    prepared++;
  }
  return prepared;
}

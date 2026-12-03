import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareBlurFills, run } from "./blur-fill";
import { compileCanonicalComposition } from "./canonical-composition";
import { canonicalFixture } from "./canonical-composition.test";

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true });
});

const index = `<div data-composition-id="main" data-width="1080" data-height="1920">
<div data-composition-src="source-scene-1.html" data-start="0" data-duration="4" data-playback-start="10"></div></div>`;
const scene = `<video id="fill" class="clip canonical-video canonical-fill" data-start="0" data-duration="60" data-media-start="0" data-source-duration="60" src="assets/a.mp4" style="inset:0;filter:blur(40px) brightness(0.7);"></video><video id="picture" src="assets/a.mp4"></video>`;

async function project(sceneHtml = scene) {
  const directory = await mkdtemp(join(tmpdir(), "blur-fill-"));
  directories.push(directory);
  await writeFile(join(directory, "index.html"), index);
  await writeFile(join(directory, "source-scene-1.html"), sceneHtml);
  return directory;
}

const read = (directory: string) => readFile(join(directory, "source-scene-1.html"), "utf8");

describe("prepared blurred backgrounds", () => {
  test("replace only the background, for the part that is played", async () => {
    const directory = await project();
    const commands: string[][] = [];
    const prepared = await prepareBlurFills(directory, async (command) => {
      commands.push(command);
      return { ok: true, output: "bt709" };
    });
    expect(prepared).toBe(1);
    const encode = commands[1]!;
    expect(encode[encode.indexOf("-ss") + 1]).toBe("8.5");
    expect(encode[encode.indexOf("-t") + 1]).toBe("7");
    const html = await read(directory);
    expect(html).toContain(
      'data-start="8.5" data-duration="7" data-media-start="0" data-source-duration="7" src="assets/blur-source-scene-1.mp4"',
    );
    expect(html).not.toContain("filter:");
    expect(html).toContain('<video id="picture" src="assets/a.mp4">');
  });

  test("stay in the browser for HDR footage and after a failed encode", async () => {
    for (const execute of [
      async () => ({ ok: true, output: "arib-std-b67" }),
      async (command: string[]) => ({ ok: command[0]!.endsWith("ffprobe"), output: "bt709" }),
    ]) {
      const directory = await project();
      expect(await prepareBlurFills(directory, execute)).toBe(0);
      expect(await read(directory)).toBe(scene);
    }
  });

  test("do not wait for a stuck tool", async () => {
    expect((await run(["sleep", "20"], 50)).ok).toBe(false);
  });

  test("leave the rest to the browser once their time is spent", async () => {
    const directory = await project();
    const execute = async () => ({ ok: true, output: "bt709" });
    expect(await prepareBlurFills(directory, execute, 0)).toBe(0);
    expect(await read(directory)).toBe(scene);
  });

  test("recognise the backgrounds that the composition really writes", async () => {
    const plan = canonicalFixture();
    plan.width = 180;
    plan.height = 320;
    plan.scenes[0]!.crop = { x: 0, y: 40, width: 640, height: 280 };
    plan.scenes[0]!.fit = "contain";
    const paths = new Map(plan.assets.map(({ id }) => [id, `assets/${id}.mp4`]));
    const output = compileCanonicalComposition(plan, paths);
    const directory = await project(output.files.get("source-scene-1.html")!);
    await writeFile(join(directory, "index.html"), output.html);
    const commands: string[][] = [];
    const prepared = await prepareBlurFills(directory, async (command) => {
      commands.push(command);
      return { ok: true, output: "bt709" };
    });
    expect(prepared).toBe(1);
    // The background repeats the middle of the shown part, never the bars around it.
    expect(commands[1]!.join(" ")).toContain("crop=iw*0.24609:ih*0.77778:iw*0.37695:ih*0.11111,");
    const html = await read(directory);
    expect(html).toContain('src="assets/blur-source-scene-1.mp4"');
    expect(html).toContain('style="object-fit:cover;transform:scale(1.12)"');
  });
});

import { pipeline } from "node:stream/promises";
import { constants } from "node:fs";
import { cp, lstat, mkdir, mkdtemp, open, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { localizeGsap } from "./assets";
import { resolveBackgroundRemovalModel } from "./ai-routing";
import { compositionMaxBytes } from "./composition-limits";
import { runSandboxProcess, sandboxProcessLimits, type SandboxKind } from "./sandbox-process";
import { SandboxQueue } from "./sandbox-queue";
import { renderResourceLimits, RENDER_CPU_LIMIT_ENV } from "../../engine/src/utils/renderResources";
import { tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, relative } from "node:path";
import type {
  MediaProcessingJobState,
  RenderJobState,
  StudioApiAdapter,
} from "@hyperframes/studio-server";

type RenderOptions = Parameters<StudioApiAdapter["startRender"]>[0];
type ThumbnailOptions = Parameters<NonNullable<StudioApiAdapter["generateThumbnail"]>>[0];
type BackgroundOptions = Parameters<NonNullable<StudioApiAdapter["startBackgroundRemoval"]>>[0];
type ProbeOptions = { project: { id: string; dir: string } };
const sandboxQueue = new SandboxQueue();
const skippedFiles = new Set(["renders", "node_modules", ".git"]);

async function readOutput(path: string): Promise<Buffer> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 1024 * 1024 * 1024) throw new Error("Invalid sandbox output");
    return await file.readFile();
  } finally {
    await file.close();
  }
}

/** Rendering can produce large videos; copy with bounded stream buffers. */
export async function saveRenderOutput(source: string, destination: string): Promise<void> {
  const input = await open(
    source,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const info = await input.stat();
    if (!info.isFile() || !info.size || info.size > 1024 ** 3)
      throw new Error("Invalid sandbox output");
    await mkdir(dirname(destination), { recursive: true });
    const output = await open(
      destination,
      constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await pipeline(input.createReadStream(), output.createWriteStream());
    } finally {
      await output.close();
    }
  } finally {
    await input.close();
  }
}

/** Each job sees only immutable application files and its own disposable project. */
export function sandboxArguments(directory: string): string[] {
  // Read the container quota before bwrap hides cgroups and clears the environment.
  // A two-CPU ceiling keeps capture at one worker and leaves room for Chrome.
  const cpuBudget = Math.max(1, Math.min(2, renderResourceLimits().cpuCount));
  return [
    "--die-with-parent",
    "--new-session",
    "--unshare-all",
    "--cap-drop",
    "ALL",
    "--clearenv",
    "--ro-bind",
    "/usr",
    "/usr",
    "--ro-bind",
    "/lib",
    "/lib",
    "--ro-bind",
    "/bin",
    "/bin",
    "--ro-bind-try",
    "/lib64",
    "/lib64",
    "--ro-bind",
    "/app",
    "/app",
    "--dir",
    "/etc",
    "--ro-bind",
    "/etc/hosts",
    "/etc/hosts",
    "--ro-bind",
    "/etc/alternatives",
    "/etc/alternatives",
    "--ro-bind",
    "/etc/ld.so.cache",
    "/etc/ld.so.cache",
    "--ro-bind-try",
    "/etc/fonts",
    "/etc/fonts",
    "--proc",
    "/proc",
    "--dev",
    "/dev",
    "--tmpfs",
    "/tmp",
    "--bind",
    directory,
    "/job",
    "--chdir",
    "/job/project",
    "--setenv",
    "PATH",
    "/usr/local/bin:/usr/bin:/bin",
    "--setenv",
    "HOME",
    "/app/sandbox-home",
    "--setenv",
    "XDG_CONFIG_HOME",
    "/tmp/config",
    "--setenv",
    "XDG_CACHE_HOME",
    "/tmp/cache",
    "--setenv",
    "NODE_ENV",
    "production",
    "--setenv",
    "PRODUCER_HEADLESS_SHELL_PATH",
    "/usr/lib/chromium/chromium",
    "--setenv",
    "SNEEPCUT_SANDBOX_CHILD",
    "1",
    "--setenv",
    RENDER_CPU_LIMIT_ENV,
    String(cpuBudget),
    "/usr/local/bin/bun",
    "/app/packages/sneepcut-server/src/sandbox-worker.ts",
  ];
}

async function sandboxFile(path: string) {
  const stat = await lstat(path);
  if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile()))
    throw new Error("Unsupported project file");
  return stat;
}

async function sourceBytes(
  directory: string,
  maximum: number,
  signal: AbortSignal,
): Promise<number> {
  let bytes = 0;
  for (const name of await readdir(directory)) {
    signal.throwIfAborted();
    if (skippedFiles.has(name)) continue;
    const path = join(directory, name);
    const stat = await sandboxFile(path);
    bytes += stat.isDirectory() ? await sourceBytes(path, maximum - bytes, signal) : stat.size;
    if (bytes > maximum) throw new Error("Project exceeds the configured sandbox source budget");
  }
  return bytes;
}

async function runJob(
  kind: SandboxKind,
  options: RenderOptions | ThumbnailOptions | BackgroundOptions | ProbeOptions,
  signal: AbortSignal,
  onProgress?: (progress: number, stage?: string) => void,
  onStarted?: () => void,
): Promise<{ main: Buffer; background?: Buffer }> {
  if (process.platform !== "linux") throw new Error("Studio rendering requires the Linux sandbox");
  const canonical = await lstat(join(options.project.dir, ".canonical-composition"))
    .then((info) => info.isFile() && !info.isSymbolicLink())
    .catch(() => false);
  const maxBytes = canonical ? compositionMaxBytes() : 512 * 1024 * 1024;
  const size = await sourceBytes(options.project.dir, maxBytes, signal);
  const release = await sandboxQueue.acquire(size, signal, sandboxProcessLimits(kind).wallMilliseconds);
  let directory: string | undefined;
  try {
    signal.throwIfAborted();
    onStarted?.();
    directory = await mkdtemp(join(tmpdir(), "studio-job-"));
    let bytes = 0;
    const htmlFiles: string[] = [];
    await cp(options.project.dir, join(directory, "project"), {
      recursive: true,
      filter: async (source) => {
        signal.throwIfAborted();
        if (skippedFiles.has(basename(source))) return false;
        const stat = await sandboxFile(source);
        if (stat.isFile()) bytes += stat.size;
        if (stat.isFile() && extname(source).toLowerCase() === ".html")
          htmlFiles.push(relative(options.project.dir, source));
        if (bytes > maxBytes)
          throw new Error("Project exceeds the configured sandbox source budget");
        return true;
      },
    });
    for (const htmlFile of htmlFiles) {
      const path = join(directory, "project", htmlFile);
      await writeFile(path, localizeGsap(await readFile(path, "utf8")));
    }
    const output =
      kind === "render" && "format" in options
        ? `result.${options.format}`
        : kind === "background" && "outputPath" in options
          ? `result${extname(options.outputPath)}`
          : kind === "probe"
            ? "result.json"
            : "result.image";
    let backgroundOptions = {};
    if ("inputPath" in options) {
      const input = relative(options.project.dir, options.inputPath);
      if (input.startsWith("..") || isAbsolute(input)) throw new Error("Input outside project");
      backgroundOptions = {
        inputPath: `/job/project/${input}`,
        backgroundOutputPath: options.backgroundOutputPath
          ? `/job/background${extname(options.backgroundOutputPath)}`
          : undefined,
      };
    }
    await writeFile(
      join(directory, "request.json"),
      JSON.stringify({
        kind,
        options: {
          ...options,
          signal: undefined,
          project: { id: options.project.id, dir: "/job/project" },
          outputPath: `/job/${output}`,
          telemetryOptOut: true,
          ...backgroundOptions,
        },
      }),
    );
    await runSandboxProcess({
      kind,
      commandArguments: sandboxArguments(directory),
      signal,
      onProgress,
    });
    if (kind === "render" && "jobId" in options) {
      await saveRenderOutput(join(directory, output), options.outputPath);
      return { main: Buffer.alloc(0) };
    }
    return {
      main: await readOutput(join(directory, output)),
      background:
        "backgroundOutputPath" in options && options.backgroundOutputPath
          ? await readOutput(join(directory, `background${extname(options.backgroundOutputPath)}`))
          : undefined,
    };
  } finally {
    try {
      if (directory) await rm(directory, { recursive: true, force: true });
    } finally {
      release();
    }
  }
}

export async function sandboxProbeAudio(project: ProbeOptions["project"]): Promise<boolean> {
  const result = await runJob("probe", { project }, new AbortController().signal);
  const metadata: unknown = JSON.parse(result.main.toString());
  if (
    !metadata ||
    typeof metadata !== "object" ||
    !("hasAudio" in metadata) ||
    typeof metadata.hasAudio !== "boolean"
  )
    throw new Error("Invalid media probe result");
  return metadata.hasAudio;
}

export interface SandboxJobCompletion {
  cancel(): void;
  settled: Promise<void>;
}

export function startSandboxRender(
  options: RenderOptions,
  persist?: () => Promise<void>,
): RenderJobState & SandboxJobCompletion {
  let startedAt = Date.now();
  const controller = new AbortController();
  const state: RenderJobState = {
    id: options.jobId,
    status: "rendering",
    progress: 0,
    stage: "Waiting for render capacity",
    outputPath: options.outputPath,
    cancel: () => controller.abort(),
  };
  const settled = (async () => {
    try {
      await runJob(
        "render",
        options,
        controller.signal,
        (progress, stage) => {
          state.progress = progress;
          state.stage = stage;
        },
        () => {
          startedAt = Date.now();
          state.stage = "Preparing render";
        },
      );
      if (controller.signal.aborted) {
        await rm(options.outputPath, { force: true });
        state.status = "cancelled";
        return;
      }
      await mkdir(join(options.project.dir, "renders"), { recursive: true });
      await writeFile(
        options.outputPath.replace(/\.(mp4|webm|mov)$/, ".meta.json"),
        JSON.stringify({ status: "complete", durationMs: Date.now() - startedAt }),
      );
      if (controller.signal.aborted) {
        await rm(options.outputPath, { force: true });
        await rm(options.outputPath.replace(/\.(mp4|webm|mov)$/, ".meta.json"), { force: true });
        state.status = "cancelled";
        return;
      }
      await persist?.();
      state.status = "complete";
      state.progress = 100;
    } catch (error) {
      state.status = controller.signal.aborted ? "cancelled" : "failed";
      state.error = error instanceof Error ? error.message : String(error);
    }
  })();
  return Object.assign(state, { settled, cancel: () => controller.abort() });
}

export async function sandboxThumbnail(options: ThumbnailOptions): Promise<Buffer> {
  return (await runJob("thumbnail", options, options.signal)).main;
}

export function startSandboxBackgroundRemoval(
  options: BackgroundOptions,
  persist?: () => Promise<void>,
): MediaProcessingJobState & SandboxJobCompletion {
  const controller = new AbortController();
  const state: MediaProcessingJobState = {
    id: options.jobId,
    status: "processing",
    progress: 0,
    inputAssetPath: options.inputAssetPath,
    outputAssetPath: options.outputAssetPath,
    outputPath: options.outputPath,
    backgroundOutputPath: options.backgroundOutputPath,
    backgroundOutputAssetPath: options.backgroundOutputAssetPath,
  };
  const settled = (async () => {
    try {
      const signal = controller.signal;
      const model = await resolveBackgroundRemovalModel(signal);
      const result = await runJob(
        "background",
        { ...options, model },
        signal,
        (progress, stage) => {
          state.progress = progress;
          state.stage = stage;
        },
      );
      await mkdir(dirname(options.outputPath), { recursive: true });
      await writeFile(options.outputPath, result.main);
      if (options.backgroundOutputPath && result.background)
        await writeFile(options.backgroundOutputPath, result.background);
      await persist?.();
      state.status = "complete";
      state.progress = 100;
    } catch (error) {
      state.status = "failed";
      state.error = error instanceof Error ? error.message : String(error);
    }
  })();
  return Object.assign(state, { settled, cancel: () => controller.abort() });
}

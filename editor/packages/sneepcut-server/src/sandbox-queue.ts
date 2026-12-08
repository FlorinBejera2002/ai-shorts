import { readFileSync, statfsSync } from "node:fs";
import { tmpdir } from "node:os";
import { renderResourceLimits } from "../../engine/src/utils/renderResources";

const MiB = 1024 ** 2;
const scratchOverhead = 512 * MiB;
const renderCpuBudget = 2;

interface Resources {
  cpuLimit: number;
  cpuSamplePending: boolean;
  hostIdleFraction?: number;
  hostCpuCount?: number;
  containerBusyCores?: number;
  hostFreeBytes?: number;
  containerFreeBytes?: number;
  freePids?: number;
  scratchFreeBytes?: number;
  scratchInMemory?: boolean;
}

function read(path: string) {
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return "";
  }
}

function field(contents: string, key: string) {
  const value = contents.split("\n").find((line) => line.startsWith(key + " "));
  return value === undefined ? undefined : Number(value.trim().split(/\s+/)[1]);
}

function remaining(limit: string, used: string, reclaimable = 0) {
  if (!limit || !used) return;
  if (limit === "max") return Infinity;
  const bytes = Number(limit) - Math.max(0, Number(used) - reclaimable);
  return Number.isFinite(bytes) ? Math.max(0, bytes) : undefined;
}

function readScratch() {
  try {
    const stats = statfsSync(tmpdir());
    return {
      scratchFreeBytes: stats.bavail * stats.bsize,
      scratchInMemory: stats.type === 0x01021994,
    };
  } catch {
    return {};
  }
}

function resourceSampler(): () => Resources {
  const cgroup = "/sys/fs/cgroup/";
  const sample = () => {
    const cpuStats = read("/proc/stat");
    const [user, nice, system, idle, wait, irq, softirq, steal] = cpuStats
      .split("\n", 1)[0]
      .split(/\s+/)
      .slice(1)
      .map(Number);
    const total = user + nice + system + idle + wait + irq + softirq + steal;
    return {
      at: performance.now(),
      host: Number.isFinite(total) ? { total, idle } : undefined,
      hostCpuCount: cpuStats.split("\n").filter((line) => /^cpu\d+\s/.test(line)).length,
      container: field(read(cgroup + "cpu.stat"), "usage_usec"),
    };
  };
  let previous: ReturnType<typeof sample> | undefined;
  let hostIdleFraction: number | undefined;
  let containerBusyCores: number | undefined;
  return () => {
    const current = sample();
    if (previous && current.at - previous.at > 5000) previous = undefined;
    const elapsed = previous ? current.at - previous.at : 0;
    if (!previous || elapsed >= 500) {
      const old = previous;
      previous = current;
      hostIdleFraction = undefined;
      containerBusyCores = undefined;
      if (current.host && old?.host && current.host.total > old.host.total)
        hostIdleFraction =
          (current.host.idle - old.host.idle) / (current.host.total - old.host.total);
      if (
        current.container !== undefined &&
        old?.container !== undefined &&
        current.container >= old.container
      )
        containerBusyCores = (current.container - old.container) / (elapsed * 1000);
    }
    const hostFreeKiB = field(read("/proc/meminfo"), "MemAvailable:");
    return {
      cpuLimit: renderResourceLimits().cpuCount,
      cpuSamplePending:
        hostIdleFraction === undefined && current.host !== undefined && elapsed < 500,
      hostIdleFraction,
      hostCpuCount: current.hostCpuCount,
      containerBusyCores,
      hostFreeBytes: hostFreeKiB === undefined ? undefined : hostFreeKiB * 1024,
      containerFreeBytes: remaining(
        read(cgroup + "memory.max"),
        read(cgroup + "memory.current"),
        field(read(cgroup + "memory.stat"), "inactive_file"),
      ),
      freePids: remaining(read(cgroup + "pids.max"), read(cgroup + "pids.current")),
      ...readScratch(),
    };
  };
}

interface Entry {
  sourceBytes: number;
  start: () => void;
}

/** Admit queued sandboxes using current resource headroom and per-job reservations. */
export class SandboxQueue {
  private readonly waiting: Entry[] = [];
  private readonly active = new Set<Entry>();
  private poll?: ReturnType<typeof setTimeout>;
  private lastStart = -Infinity;

  constructor(
    private readonly sample = resourceSampler(),
    private readonly pollMs = 1000,
  ) {}

  acquire(sourceBytes: number, signal: AbortSignal, waitMs: number): Promise<() => void> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const removeListeners = () => {
        signal.removeEventListener("abort", abort);
        clearTimeout(deadline);
      };
      const remove = (error: unknown) => {
        removeListeners();
        this.waiting.splice(this.waiting.indexOf(entry), 1);
        reject(error);
        this.drain();
      };
      const abort = () => remove(signal.reason);
      const entry: Entry = {
        sourceBytes,
        start: () => {
          removeListeners();
          this.active.add(entry);
          resolve(() => {
            if (this.active.delete(entry)) this.drain();
          });
        },
      };
      const deadline = setTimeout(
        () => remove(new Error("Timed out waiting for Studio render capacity")),
        waitMs,
      );
      signal.addEventListener("abort", abort, { once: true });
      this.waiting.push(entry);
      this.drain();
    });
  }

  private canStart(entry: Entry, available: Resources) {
    const active = this.active.size;
    if (available.cpuSamplePending) return false;
    if (active && performance.now() - this.lastStart < this.pollMs) return false;
    if ((available.hostIdleFraction ?? 1) < 0.1) return false;
    const cpuBudget = Math.min(renderCpuBudget, available.cpuLimit);
    if ((active + 1) * cpuBudget > available.cpuLimit) return false;
    if (available.cpuLimit - (available.containerBusyCores ?? 0) < (active ? cpuBudget : 0.25))
      return false;
    if (
      active &&
      available.hostCpuCount !== undefined &&
      (available.hostIdleFraction ?? 0) * available.hostCpuCount < cpuBudget
    )
      return false;

    const fileMemory = available.scratchInMemory ? entry.sourceBytes + scratchOverhead : 0;
    const memoryNeeded = 1024 * MiB + fileMemory + active * 768 * MiB;
    if (
      Math.min(available.hostFreeBytes ?? Infinity, available.containerFreeBytes ?? Infinity) <
      memoryNeeded
    )
      return false;
    if ((available.scratchFreeBytes ?? Infinity) < entry.sourceBytes) return false;
    if (active === 0) return true;

    // Reserve space for every admitted input before its copy appears in statfs.
    const scratchNeeded = [...this.active, entry].reduce(
      (sum, item) => sum + item.sourceBytes + scratchOverhead,
      0,
    );
    return (
      available.containerBusyCores !== undefined &&
      available.hostIdleFraction !== undefined &&
      available.hostFreeBytes !== undefined &&
      available.containerFreeBytes !== undefined &&
      (available.freePids ?? 0) >= 192 &&
      (available.scratchFreeBytes ?? 0) >= scratchNeeded
    );
  }

  private drain() {
    clearTimeout(this.poll);
    if (!this.waiting.length) return;
    // Admit at most one per sample so both jobs cannot consume the same headroom.
    const entry = this.waiting[0];
    if (this.canStart(entry, this.sample())) {
      this.waiting.shift();
      this.lastStart = performance.now();
      entry.start();
    }
    if (this.waiting.length) this.poll = setTimeout(() => this.drain(), this.pollMs);
  }
}

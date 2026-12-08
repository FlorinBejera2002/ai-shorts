import { expect, test } from "bun:test";
import { SandboxQueue } from "./sandbox-queue";

const GiB = 1024 ** 3;
const healthy = {
  cpuLimit: 4,
  cpuSamplePending: false,
  hostIdleFraction: 0.6,
  hostCpuCount: 8,
  containerBusyCores: 0.4,
  hostFreeBytes: 16 * GiB,
  containerFreeBytes: 5 * GiB,
  freePids: 420,
  scratchFreeBytes: 3 * GiB,
  scratchInMemory: true,
};

test.each([
  ["host CPU", { hostIdleFraction: 0.03 }],
  ["container CPU", { containerBusyCores: 3.8 }],
  ["host memory", { hostFreeBytes: GiB }],
  ["container memory", { containerFreeBytes: GiB }],
  ["scratch space", { scratchFreeBytes: GiB }],
  ["process limit", { freePids: 180 }],
] as const)(
  "%s pressure holds the second render until capacity returns",
  async (_name, pressure) => {
    let resources = healthy;
    const queue = new SandboxQueue(() => resources, 5);
    const signal = new AbortController().signal;
    const releaseFirst = await queue.acquire(8 * 1024 ** 2, signal, 500);
    resources = { ...healthy, ...pressure };
    let secondStarted = false;
    const second = queue.acquire(8 * 1024 ** 2, signal, 500).then((release) => {
      secondStarted = true;
      return release;
    });
    await Bun.sleep(25);
    expect(secondStarted).toBe(false);
    resources = healthy;
    const releaseSecond = await second;
    // The second admission resumed while the first still held its slot.
    expect(secondStarted).toBe(true);
    releaseSecond();
    releaseFirst();
  },
);

test("resource pressure queues the first render, with bounded waiting", async () => {
  const queue = new SandboxQueue(() => ({ ...healthy, hostIdleFraction: 0 }), 5);
  await expect(queue.acquire(0, new AbortController().signal, 25)).rejects.toThrow(
    "Timed out waiting for Studio render capacity",
  );
});

test("concurrency grows past two and follows available CPU and memory", async () => {
  let resources = {
    ...healthy,
    cpuLimit: 12,
    hostCpuCount: 12,
    containerFreeBytes: 16 * GiB,
    scratchFreeBytes: 16 * GiB,
    freePids: Infinity,
  };
  const queue = new SandboxQueue(() => resources, 5);
  const signal = new AbortController().signal;
  const releases: Array<() => void> = [];
  for (let count = 0; count < 5; count++) releases.push(await queue.acquire(0, signal, 500));
  resources = { ...resources, containerFreeBytes: GiB };
  let started = false;
  const pending = queue.acquire(0, signal, 500).then((release) => {
    started = true;
    return release;
  });
  await Bun.sleep(25);
  expect(started).toBe(false);
  resources = { ...resources, containerFreeBytes: 16 * GiB };
  releases.push(await pending);
  expect(releases).toHaveLength(6);
  releases.forEach((release) => release());
});

test("the queue accepts more than 32 waiting jobs and removes cancelled entries", async () => {
  const queue = new SandboxQueue(() => ({ ...healthy, hostIdleFraction: 0 }), 5);
  const controller = new AbortController();
  const waiting = Array.from({ length: 40 }, () =>
    queue.acquire(0, controller.signal, 500).catch((error: unknown) => error),
  );
  controller.abort(new Error("cancelled"));
  const results = await Promise.all(waiting);
  expect(results.every((error) => error instanceof Error && error.message === "cancelled")).toBe(
    true,
  );
});

test("cancellation removes a queued render without disturbing FIFO order", async () => {
  const queue = new SandboxQueue(() => ({ ...healthy, cpuLimit: 2 }), 5);
  const signal = new AbortController().signal;
  const releaseFirst = await queue.acquire(0, signal, 500);
  const cancelled = new AbortController();
  const abandoned = queue.acquire(0, cancelled.signal, 500);
  const waiting = [queue.acquire(0, signal, 500), queue.acquire(0, signal, 500)];
  cancelled.abort(new Error("cancelled while queued"));
  await expect(abandoned).rejects.toThrow("cancelled while queued");
  releaseFirst();
  expect(await Promise.race(waiting.map((job, index) => job.then(() => index)))).toBe(0);
  (await waiting[0])();
  (await waiting[1])();
});

import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";
import type { RequestHandler } from "express";

type Metric = { dur: number; count: number };

type TimingStore = { metrics: Map<string, Metric> };

// One store per request. AsyncLocalStorage follows the request through every await, so code
// far from Express (the database drivers) can record time without receiving `req`.
const storage = new AsyncLocalStorage<TimingStore>();

/**
 * Adds `ms` to a metric of the current request. Outside a request (startup, scripts) it does
 * nothing. Durations are added up: two queries that run in parallel count twice, so a metric
 * can exceed the total.
 */
export function recordTiming(name: string, ms: number) {
  addTo(storage.getStore(), name, ms);
}

/**
 * Returns a recorder bound to the current request, for time that ends in a callback that may
 * run in another request's context. Pooled TCP connections are the case: their events run in
 * the context of the request that opened the socket, not the one using it now.
 */
export function bindTimingRecorder(): (name: string, ms: number) => void {
  const store = storage.getStore();
  return (name, ms) => addTo(store, name, ms);
}

function addTo(store: TimingStore | undefined, name: string, ms: number) {
  if (!store) return;
  const metric = store.metrics.get(name) ?? { dur: 0, count: 0 };
  metric.dur += ms;
  metric.count += 1;
  store.metrics.set(name, metric);
}

/** Measures how long a promise takes and records it under `name`. */
export async function timed<T>(name: string, work: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    recordTiming(name, performance.now() - start);
  }
}

function formatHeader(metrics: Map<string, Metric>, total: number) {
  const entries = [`total;dur=${total.toFixed(1)}`];
  for (const [name, { dur, count }] of metrics) {
    entries.push(`${name};dur=${dur.toFixed(1)};desc="${count}x"`);
  }
  return entries.join(", ");
}

/**
 * Server-Timing header (https://www.w3.org/TR/server-timing/): the browser shows it in
 * DevTools (Network → Timing), which splits the network and Vercel from our code and the
 * database. It only carries durations, never queries or data.
 */
export const serverTiming: RequestHandler = (_req, res, next) => {
  const start = performance.now();
  const store: TimingStore = { metrics: new Map() };

  // Headers can only be set before they are sent. Every response path (res.json, res.end,
  // Better Auth's handler) ends up in writeHead, so the header is added there, at the last
  // moment, with everything measured so far.
  const writeHead = res.writeHead;
  res.writeHead = function (this: typeof res, ...args: Parameters<typeof writeHead>) {
    if (!res.headersSent) {
      res.setHeader("Server-Timing", formatHeader(store.metrics, performance.now() - start));
    }
    return writeHead.apply(this, args);
  } as typeof writeHead;

  storage.run(store, next);
};

import type { Bus, BusEvent } from "./core/bus";

declare global {
  // shared across Next route modules, which may not share module state
  var __zeonViewers: Set<(e: BusEvent) => void> | undefined;
}
const viewers = () => (globalThis.__zeonViewers ??= new Set());

/** A screen that shows the searches started from the Muse app. Returns how to stop. */
export function watchRuns(fn: (e: BusEvent) => void): () => void {
  viewers().add(fn);
  return () => void viewers().delete(fn);
}

export const showRun = (bus: Bus) => bus.subscribe((e) => viewers().forEach((fn) => fn(e)));

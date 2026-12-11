// shortcut: in-memory lock (and approvals) for a single process (next dev/start), upgrade if deployed to serverless
declare global {
  var __zeonRunning: boolean | undefined;
}

export function tryStartRun(): boolean {
  if (globalThis.__zeonRunning) return false;
  globalThis.__zeonRunning = true;
  return true;
}

export function endRun(): void {
  globalThis.__zeonRunning = false;
}

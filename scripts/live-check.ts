// Runs the live demo N times without writing anything and reports price, time, fallbacks and the recording criteria.
// Usage: pnpm -s tsx --env-file=.env.local scripts/live-check.ts [N]
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { getSql } from "../src/db/client";
import { buildLiveDeps } from "../src/scenario/build-live";
import { runTacos } from "../src/scenario/tacos";
import { checkRecording } from "../src/view/recording-criteria";

const runs = Number(process.argv[2] ?? 3);
async function main() {
try {
  for (let i = 1; i <= runs; i++) {
    const bus = new Bus();
    const t0 = Date.now();
    try {
      const r = await runTacos({ ...buildLiveDeps(bus), approvals: createApprovalGate(bus, { timeoutMs: 120_000, policy: () => false }) });
      const events = bus.events();
      const fallbacks = events.filter((e) => (e.data as { usedFallback?: boolean }).usedFallback).length;
      const categories = events.filter((e) => e.kind === "blocked").map((e) => (e.data as { category?: string }).category);
      const why = checkRecording(events);
      console.log(`#${i} $${r.pricePerPerson} ${((Date.now() - t0) / 1000).toFixed(1)} s respaldos=${fallbacks} antispam=${categories.join(",")} criterios=${why.length ? why.join("; ") : "OK"}`);
    } catch (e) {
      console.log(`#${i} ERROR ${e instanceof Error ? e.message : String(e)}`);
    }
  }
} finally {
  await getSql().end();
}
}
void main();

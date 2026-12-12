// One live run in the terminal, without writing anything. The owner says "yes" to the question.
// Usage: pnpm -s tsx --env-file=.env.local scripts/run-console.ts ["pedido"]
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { buildLiveDeps } from "../src/scenario/build-live";
import { runCompras } from "../src/scenario/compras";

const bus = new Bus();
bus.subscribe((e) => console.log(`${String(e.at).padStart(6)}ms ${e.kind.padEnd(18)} ${e.actor.padEnd(8)} ${JSON.stringify(e.data).slice(0, 300)}`));
runCompras({ ...buildLiveDeps(bus), approvals: createApprovalGate(bus, { timeoutMs: 120_000, policy: () => true }) }, process.argv[2])
  .then((r) => console.log("\n", r.summary))
  .catch((e) => {
    console.error("ERROR", e);
    process.exitCode = 1;
  });

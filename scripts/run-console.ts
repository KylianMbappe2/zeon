// Live run in the terminal: real agents where credentials exist, fallbacks elsewhere. The owner says "no" to the first approval.
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { getSql } from "../src/db/client";
import { buildLiveDeps } from "../src/scenario/build-live";
import { runCompras } from "../src/scenario/compras";

const bus = new Bus();
bus.subscribe((e) => console.log(`${String(e.at).padStart(6)}ms ${e.kind.padEnd(18)} ${e.actor.padEnd(8)} ${JSON.stringify(e.data).slice(0, 160)}`));
runCompras({ ...buildLiveDeps(bus), approvals: createApprovalGate(bus, { timeoutMs: 120_000, policy: () => false }) })
  .then((r) => console.log("\n", r.summary))
  .catch((e) => {
    console.error("ERROR", e);
    process.exitCode = 1;
  })
  .finally(() => getSql().end());

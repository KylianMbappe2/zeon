// Re-record recordings/demo.json from a real live run. The owner says "no" to the first approval.
import { writeFileSync } from "node:fs";
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { getSql } from "../src/db/client";
import { buildLiveDeps } from "../src/scenario/build-live";
import { checkRecording } from "../src/view/recording-criteria";
import { runCompras } from "../src/scenario/compras";

const bus = new Bus();
bus.subscribe((e) => console.log(`${String(e.at).padStart(6)}ms ${e.kind.padEnd(18)} ${e.actor.padEnd(8)} ${JSON.stringify(e.data).slice(0, 120)}`));
runCompras({ ...buildLiveDeps(bus), approvals: createApprovalGate(bus, { timeoutMs: 120_000, policy: () => false }) })
  .then((r) => {
    const why = checkRecording(bus.events());
    if (why.length) {
      console.error(`\nNo se escribió recordings/demo.json; la corrida no cumple los criterios:\n- ${why.join("\n- ")}`);
      process.exitCode = 1;
      return;
    }
    writeFileSync("recordings/demo.json", JSON.stringify(bus.events(), null, 2));
    const counts: Record<string, number> = {};
    for (const e of bus.events()) counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    console.log("\n", r.summary, "\n", counts);
  })
  .catch((e) => {
    console.error("ERROR", e);
    process.exitCode = 1;
  })
  .finally(() => getSql().end());

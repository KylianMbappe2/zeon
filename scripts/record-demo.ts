// Re-record recordings/demo.json from a real live run. The owner says "yes" to the question.
// Usage: pnpm -s tsx --env-file=.env.local scripts/record-demo.ts ["pedido"]
import { writeFileSync } from "node:fs";
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { buildLiveDeps } from "../src/scenario/build-live";
import { runCompras } from "../src/scenario/compras";
import { checkRecording } from "../src/view/recording-criteria";

const bus = new Bus();
bus.subscribe((e) => console.log(`${String(e.at).padStart(6)}ms ${e.kind.padEnd(18)} ${e.actor.padEnd(8)} ${JSON.stringify(e.data).slice(0, 260)}`));
runCompras({ ...buildLiveDeps(bus), approvals: createApprovalGate(bus, { timeoutMs: 120_000, policy: () => true }) }, process.argv[2])
  .then((r) => {
    console.log("\n", r.summary);
    const why = checkRecording(bus.events());
    if (why.length) {
      console.error(`\nNo se escribió recordings/demo.json; la corrida no cumple los criterios:\n- ${why.join("\n- ")}`);
      process.exitCode = 1;
      return;
    }
    writeFileSync("recordings/demo.json", JSON.stringify(bus.events(), null, 2));
  })
  .catch((e) => {
    console.error("ERROR", e);
    process.exitCode = 1;
  });

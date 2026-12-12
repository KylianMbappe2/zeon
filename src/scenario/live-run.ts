import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getSql } from "../db/client";
import { saveRun } from "../db/runs";
import { endRun } from "../run-lock";
import { runCompras, type ComprasDeps } from "./compras";

/** One live search, start to finish: errors go to the bus, the run is saved, and the run lock is freed. Never rejects. */
export async function runAndSave(deps: () => ComprasDeps, bus: ComprasDeps["bus"], request: string): Promise<void> {
  try {
    await runCompras(deps(), request);
  } catch (e) {
    bus.emit({ kind: "error", actor: "neo", data: { message: (e as Error).message } });
  }
  try {
    const events = bus.events();
    await writeFile(join(process.cwd(), "recordings/last-run.json"), JSON.stringify(events, null, 2));
    await saveRun(getSql(), { id: randomUUID(), mode: "live", events });
  } catch (e) {
    console.error("no se pudo guardar la corrida", e);
  } finally {
    endRun();
  }
}

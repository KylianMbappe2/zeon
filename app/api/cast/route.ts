import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BusEvent } from "@/src/core/bus";

// The recorded demo's roster, so the network shows who takes part before anyone presses Iniciar.
export async function GET() {
  const events = JSON.parse(await readFile(join(process.cwd(), "recordings/demo.json"), "utf8")) as BusEvent[];
  return Response.json(events.filter((e) => e.kind === "roster"));
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BusEvent } from "@/src/core/bus";

// The recorded demo's roster and its one request, so the screen shows who takes part before anyone presses Iniciar.
export async function GET() {
  const events = JSON.parse(await readFile(join(process.cwd(), "recordings/demo.json"), "utf8")) as BusEvent[];
  return Response.json(events.filter((e) => e.kind === "roster" || (e.kind === "message" && (e.data as { human?: boolean }).human)));
}

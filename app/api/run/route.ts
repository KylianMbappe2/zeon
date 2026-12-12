import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Bus, pace, replay, type BusEvent } from "@/src/core/bus";
import { crossSite } from "@/src/cross-site";
import { getSql } from "@/src/db/client";
import { saveRun } from "@/src/db/runs";
import { endRun, tryStartRun } from "@/src/run-lock";
import { buildLiveDeps, currentApprovals } from "@/src/scenario/build-live";
import { runCompras } from "@/src/scenario/compras";
import { MAX_REQUEST } from "@/src/view/view-state";

const encoder = new TextEncoder();
const sse = (e: BusEvent) => encoder.encode(`data: ${JSON.stringify(e)}\n\n`);
const HEADERS = { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" };

export async function GET(req: Request) {
  const denied = crossSite(req);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  const mode = params.get("mode") === "replay" ? "replay" : "live";
  const speed = Math.min(2, Math.max(0.25, Number(params.get("speed")) || 1)); // replay only; clamped so a typo cannot stall or rush it
  if (mode === "replay") return replayRun(speed);
  const request = params.get("q")?.trim() ?? "";
  if (!request || request.length > MAX_REQUEST) return new Response(`Escribe qué buscas, en ${MAX_REQUEST} caracteres o menos`, { status: 400 });
  return liveRun(request);
}

async function replayRun(speed: number) {
  const events = JSON.parse(await readFile(join(process.cwd(), "recordings/demo.json"), "utf8")) as BusEvent[];
  const stream = new ReadableStream({
    async start(controller) {
      await replay(pace(events, { minGap: 350, maxGap: 2500, before: { approval_resolved: 2000 } }), (e) => controller.enqueue(sse(e)), { speed });
      controller.close();
    },
  });
  return new Response(stream, { headers: HEADERS });
}

function liveRun(request: string) {
  if (!tryStartRun()) return new Response("Ya hay una corrida en curso", { status: 409 });
  const bus = new Bus();
  let open = true;
  const stream = new ReadableStream({
    start(controller) {
      bus.subscribe((e) => {
        if (!open) return;
        try {
          controller.enqueue(sse(e));
        } catch {
          open = false; // the viewer left; the run keeps going and is still recorded
        }
      });
      Promise.resolve()
        .then(() => runCompras(buildLiveDeps(bus), request))
        .catch((e: Error) => bus.emit({ kind: "error", actor: "neo", data: { message: e.message } }))
        .then(async () => {
          const events = bus.events();
          await writeFile(join(process.cwd(), "recordings/last-run.json"), JSON.stringify(events, null, 2));
          await saveRun(getSql(), { id: randomUUID(), mode: "live", events });
        })
        .catch((e) => console.error("no se pudo guardar la corrida", e))
        .finally(() => {
          endRun();
          if (open) controller.close();
        });
    },
    cancel() {
      open = false;
      currentApprovals()?.close(); // single-run lock makes this our gate; the viewer left (reload, closed tab): free the run lock in seconds, not after the 120 s timeout
    },
  });
  return new Response(stream, { headers: HEADERS });
}

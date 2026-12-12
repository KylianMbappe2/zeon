import type { BusEvent } from "../core/bus";
import { money, plainNumbers } from "../core/money";
import { reduceEvents } from "./view-state";

const BLOCKS = 5; // two fake offers and three notices from Hermes

/** Reasons (in Spanish) why a run is not a valid demo recording; empty means valid. */
export function checkRecording(events: BusEvent[]): string[] {
  const why: string[] = [];
  const state = reduceEvents(events);
  if (events.at(-1)?.kind !== "done") why.push("la corrida no terminó con done");
  if (typeof state.negotiation.agreed !== "number") why.push("no hubo precio acordado");
  else if (!plainNumbers(state.summary ?? "").includes(plainNumbers(money(state.negotiation.agreed)))) why.push("el resumen no menciona el precio acordado");
  if (events.filter((e) => e.kind === "thinking").length < 3) why.push("hay menos de 3 eventos thinking");
  if (events.filter((e) => e.kind === "approval_requested").length !== 1) why.push("no hubo exactamente 1 solicitud de aprobación");
  if (events.filter((e) => e.kind === "blocked").length !== BLOCKS) why.push(`no hubo exactamente ${BLOCKS} bloqueos`);
  if (state.timeline.filter((i) => i.offer && i.tone !== "blocked").length !== 2) why.push("no pasaron las 2 ofertas buenas");
  if (events.some((e) => e.kind === "home_agent" && (e.data as { usedFallback?: boolean }).usedFallback)) why.push("se usó el fallback");
  if (!/verific/i.test(state.summary ?? "")) why.push("el resumen no menciona la verificación");
  // the demo (and E2E-01) shows the antispam catching every one: each block must include manipulation
  if (events.some((e) => e.kind === "blocked" && !(e.data as { reasons?: string[] }).reasons?.includes("manipulacion"))) why.push("el antispam no marcó un bloqueo como manipulación");
  if (events.some((e) => e.kind === "summary" && (e.data as { usedFallback?: boolean }).usedFallback)) why.push("el resumen lo escribió el respaldo del notario, no el modelo");
  return why;
}

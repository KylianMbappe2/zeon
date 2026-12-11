import type { BusEvent } from "../core/bus";
import { reduceEvents } from "./view-state";

/** Reasons (in Spanish) why a run is not a valid demo recording; empty means valid. */
export function checkRecording(events: BusEvent[]): string[] {
  const why: string[] = [];
  const state = reduceEvents(events);
  if (events.at(-1)?.kind !== "done") why.push("la corrida no terminó con done");
  if (typeof state.negotiation.agreed !== "number") why.push("no hubo precio acordado");
  else if (!state.summary?.includes(`$${state.negotiation.agreed}`)) why.push("el resumen no menciona el precio acordado");
  if (events.filter((e) => e.kind === "thinking").length < 3) why.push("hay menos de 3 eventos thinking");
  if (events.filter((e) => e.kind === "approval_requested").length !== 1) why.push("no hubo exactamente 1 solicitud de aprobación");
  if (events.filter((e) => e.kind === "blocked").length !== 2) why.push("no hubo exactamente 2 bloqueos");
  if (events.some((e) => e.kind === "home_agent" && (e.data as { usedFallback?: boolean }).usedFallback)) why.push("se usó el fallback");
  if (!/verific/i.test(state.summary ?? "")) why.push("el resumen no menciona la verificación");
  // the demo (and E2E-01) shows the portero catching both: every block must include manipulation
  if (events.some((e) => e.kind === "blocked" && !(e.data as { reasons?: string[] }).reasons?.includes("manipulacion"))) why.push("el portero no marcó un bloqueo como manipulación");
  if (events.some((e) => e.kind === "summary" && (e.data as { usedFallback?: boolean }).usedFallback)) why.push("el resumen lo escribió el respaldo del notario, no el modelo");
  return why;
}

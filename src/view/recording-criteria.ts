import type { BusEvent } from "../core/bus";
import { money, plainNumbers } from "../core/money";
import { reduceEvents } from "./view-state";

/** Reasons (in Spanish) why a run is not a valid demo recording; empty means valid. */
export function checkRecording(events: BusEvent[]): string[] {
  const why: string[] = [];
  const state = reduceEvents(events);
  const of = (kind: BusEvent["kind"]) => events.filter((e) => e.kind === kind);
  const listings = state.timeline.flatMap((i) => i.listing ?? []);
  const links = state.timeline.flatMap((i) => i.link ?? []);
  const price = links.find((l) => l.price !== null)?.price;
  if (events.at(-1)?.kind !== "done") why.push("la corrida no terminó con done");
  if (links.length === 0) why.push("no se entregó ningún link");
  else if (typeof price !== "number") why.push("ningún link tiene precio");
  if (listings.filter((l) => !l.reason).length < 2) why.push("pasaron menos de 2 resultados");
  if (!listings.some((l) => l.reason)) why.push("Neo no descartó ningún resultado");
  if (of("approval_requested").length !== 1) why.push("no hubo exactamente 1 pregunta");
  if (of("blocked").length !== 1) why.push("no se frenó el aviso de Hermes");
  const deal = of("deal")[0]?.data.price;
  if (typeof deal !== "number") why.push("Neo no cerró un trato");
  else if (!plainNumbers(state.summary ?? "").includes(plainNumbers(money(deal)))) why.push("el resumen no menciona el trato");
  // the demo shows the antispam catching it, not just the contact rule
  if (of("blocked").some((e) => !(e.data as { reasons?: string[] }).reasons?.includes("manipulacion"))) why.push("el antispam no marcó el aviso");
  if (Object.values(state.agents).some((a) => a.vendor === "hermes" && a.simulated)) why.push("Hermes no es el real");
  if (events.some((e) => (e.data as { usedFallback?: boolean }).usedFallback)) why.push("se usó un respaldo");
  return why;
}

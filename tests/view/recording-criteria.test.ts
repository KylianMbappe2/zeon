import { expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { checkRecording } from "../../src/view/recording-criteria";

let seq = 0;
const ev = (kind: EventKind, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq, kind, actor: "ana", data });
const good = (): BusEvent[] => [
  ev("thinking"), ev("thinking"), ev("thinking"),
  ev("approval_requested", { id: "a1", question: "¿Reservo?", amountPerPerson: 90 }), ev("blocked", { from: "x", to: "y", reasons: ["manipulacion"] }), ev("blocked", { from: "x", to: "y", reasons: ["manipulacion"] }),
  ev("message", { topic: "reservation", type: "accept", from: "ana", to: "taqueria", body: { pricePerPerson: 90 } }),
  ev("summary", { text: "Reserva verificada por $90" }),
  ev("done"),
];

test("una corrida buena no tiene problemas", () => {
  expect(checkRecording(good())).toEqual([]);
});
test.each([
  ["no terminó con done", (e: BusEvent[]) => e.slice(0, -1), /done/],
  ["pocos thinking", (e: BusEvent[]) => e.slice(1), /thinking/],
  ["sin aprobación", (e: BusEvent[]) => e.filter((x) => x.kind !== "approval_requested"), /aprobaci/],
  ["un solo bloqueo", (e: BusEvent[]) => e.slice(0, e.findIndex((x) => x.kind === "blocked")).concat(e.slice(e.findIndex((x) => x.kind === "blocked") + 1)), /bloque/],
  ["fallback", (e: BusEvent[]) => [ev("home_agent", { usedFallback: true }), ...e], /fallback/],
  ["notario de respaldo", (e: BusEvent[]) => e.map((x) => (x.kind === "summary" ? { ...x, data: { ...x.data, usedFallback: true } } : x)), /notario/],
  ["bloqueo sin manipulación", (e: BusEvent[]) => e.map((x) => (x.kind === "blocked" ? { ...x, data: { ...x.data, reasons: ["firma_invalida"] } } : x)), /manipulaci/],
  ["sin verificación", (e: BusEvent[]) => e.map((x) => (x.kind === "summary" ? { ...x, data: { text: "Reserva lista por $90" } } : x)), /verific/],
])("falla: %s", (_n, mutate, re) => {
  expect(checkRecording(mutate(good())).join(" ")).toMatch(re);
});

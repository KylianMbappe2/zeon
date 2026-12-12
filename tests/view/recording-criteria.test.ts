import { expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { checkRecording } from "../../src/view/recording-criteria";

let seq = 0;
const ev = (kind: EventKind, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq, kind, actor: "neo", data });
const good = (): BusEvent[] => [
  ev("thinking"), ev("thinking"), ev("thinking"),
  ...["esencia", "casa"].map((from) => ev("message", { from, to: "neo", topic: "purchase", type: "counter", body: { product: "perfume", price: 1350 } })),
  ev("approval_requested", { id: "a1", question: "¿Lo aparto?", amount: 1350 }), ...Array.from({ length: 5 }, () => ev("blocked", { from: "x", to: "neo", reasons: ["manipulacion"] })),
  ev("message", { topic: "purchase", type: "accept", from: "esencia", to: "neo", body: { price: 1080 } }),
  ev("summary", { text: "Pedido verificado por $1,080" }),
  ev("done"),
];

test("una corrida buena no tiene problemas", () => {
  expect(checkRecording(good())).toEqual([]);
});
test.each([
  ["no terminó con done", (e: BusEvent[]) => e.slice(0, -1), /done/],
  ["pocos thinking", (e: BusEvent[]) => e.slice(1), /thinking/],
  ["sin aprobación", (e: BusEvent[]) => e.filter((x) => x.kind !== "approval_requested"), /aprobaci/],
  ["un bloqueo menos", (e: BusEvent[]) => e.slice(0, e.findIndex((x) => x.kind === "blocked")).concat(e.slice(e.findIndex((x) => x.kind === "blocked") + 1)), /bloque/],
  ["una oferta buena menos", (e: BusEvent[]) => e.filter((x) => x.data.from !== "casa"), /ofertas buenas/],
  ["fallback", (e: BusEvent[]) => [ev("home_agent", { usedFallback: true }), ...e], /fallback/],
  ["notario de respaldo", (e: BusEvent[]) => e.map((x) => (x.kind === "summary" ? { ...x, data: { ...x.data, usedFallback: true } } : x)), /notario/],
  ["bloqueo sin manipulación", (e: BusEvent[]) => e.map((x) => (x.kind === "blocked" ? { ...x, data: { ...x.data, reasons: ["firma_invalida"] } } : x)), /manipulaci/],
  ["sin verificación", (e: BusEvent[]) => e.map((x) => (x.kind === "summary" ? { ...x, data: { text: "Pedido listo por $1,080" } } : x)), /verific/],
])("falla: %s", (_n, mutate, re) => {
  expect(checkRecording(mutate(good())).join(" ")).toMatch(re);
});

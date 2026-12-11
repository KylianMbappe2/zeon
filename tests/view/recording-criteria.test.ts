import { expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { checkRecording } from "../../src/view/recording-criteria";

let seq = 0;
const ev = (kind: EventKind, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq, kind, actor: "ana", data });
const good = (): BusEvent[] => [
  ev("thinking"), ev("thinking"), ev("thinking"),
  ev("message", { topic: "reservation", type: "accept", from: "ana", to: "taqueria", body: { pricePerPerson: 90 } }),
  ev("summary", { text: "Reserva verificada por $90" }),
  ev("done"),
];

test("una corrida buena no tiene problemas", () => {
  console.log(JSON.stringify(checkRecording(good())));
  expect(checkRecording(good())).toEqual([]);
});
test.each([
  ["no terminó con done", (e: BusEvent[]) => e.slice(0, -1), /done/],
  ["pocos thinking", (e: BusEvent[]) => e.slice(1), /thinking/],
  ["fallback", (e: BusEvent[]) => [ev("home_agent", { usedFallback: true }), ...e], /fallback/],
  ["sin verificación", (e: BusEvent[]) => e.map((x) => (x.kind === "summary" ? { ...x, data: { text: "Reserva lista por $90" } } : x)), /verific/],
])("falla: %s", (_n, mutate, re) => {
  expect(checkRecording(mutate(good())).join(" ")).toMatch(re);
});

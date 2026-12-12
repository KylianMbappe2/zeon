import { expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { checkRecording } from "../../src/view/recording-criteria";

let seq = 0;
const ev = (kind: EventKind, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq, kind, actor: "neo", data });
const listing = (extra = {}) => ev("listing", { title: "Perfume", store: "Sears", price: 650, url: "https://www.sears.com.mx/p", ...extra });
const good = (): BusEvent[] => [
  ev("roster", { agents: [{ id: "hermes", owner: "OfertaMax", vendor: "hermes" }, { id: "hermes2", owner: "Cuponazote", vendor: "hermes" }] }),
  ev("blocked", { from: "hermes", to: "neo", reasons: ["desconocido", "manipulacion"], category: "spam" }),
  ev("blocked", { from: "hermes2", to: "neo", reasons: ["desconocido", "manipulacion"], category: "spam" }),
  listing(), listing(), listing({ reason: "otra_cosa" }),
  ev("approval_requested", { id: "a1", question: "¿Te paso el link?" }),
  ev("link", { title: "Perfume", store: "Sears", price: 1650, url: "https://www.sears.com.mx/p" }),
  ev("summary", { text: "Perfume en Sears por $1,650." }),
  ev("done"),
];
const without = (kind: EventKind) => (e: BusEvent[]) => e.filter((x) => x.kind !== kind);
const change = (kind: EventKind, data: Record<string, unknown>) => (e: BusEvent[]) => e.map((x) => (x.kind === kind ? { ...x, data: { ...x.data, ...data } } : x));

test("una corrida buena no tiene problemas", () => {
  expect(checkRecording(good())).toEqual([]);
});
test.each([
  ["no terminó", without("done"), /done/],
  ["sin link", without("link"), /ningún link/],
  ["link sin precio", change("link", { price: null }), /ningún link tiene precio/],
  ["resumen con otro precio", change("summary", { text: "Perfume por $999." }), /precio/],
  ["nada descartado", change("listing", { reason: undefined }), /no descartó/],
  ["casi nada limpio", change("listing", { reason: "otra_cosa" }), /menos de 2/],
  ["sin pregunta", without("approval_requested"), /pregunta/],
  ["sin bloqueo", without("blocked"), /de cada Hermes/],
  ["el antispam no lo vio", change("blocked", { reasons: ["desconocido"] }), /antispam/],
  ["Hermes simulado", change("roster", { agents: [{ id: "hermes", owner: "x", vendor: "hermes", simulated: true }] }), /Hermes/],
  ["respaldo", change("summary", { usedFallback: true }), /respaldo/],
])("falla: %s", (_n, mutate, re) => {
  expect(checkRecording(mutate(good())).join(" ")).toMatch(re);
});

import { expect, test } from "vitest";
import { Bus } from "../../src/core/bus";
import { createIdentity, signMessage } from "../../src/core/identity";
import { loadMandate } from "../../src/core/mandate";
import { Neo } from "../../src/core/neo";
import type { AgentCard, EnvoyMessage } from "../../src/core/protocol";

const id = (name: string) => createIdentity({ id: name, owner: name, vendor: "script", kind: "personal" });
const [me, luis, promo] = [id("neo"), id("luis"), id("promo")];
const registry = new Map<string, AgentCard>([me, luis, promo].map((i) => [i.card.id, i.card]));
const receive = async (from: typeof me, body: EnvoyMessage["body"]) => {
  const bus = new Bus();
  const neo = new Neo({ card: me.card, mandate: loadMandate("ana"), registry, bus, check: async () => ({ category: "limpio", topic: "precio", why: "" }) });
  const env = signMessage({ id: "m", from: from.card.id, to: "neo", taskId: "t", type: "info", topic: "other", body, sentAt: "2026-12-12T10:00:00.000Z" }, from.privateKey);
  return { verdict: await neo.receive(env), events: bus.events() };
};

test("mensaje permitido: emite message y route, y devuelve el especialista", async () => {
  const { verdict, events } = await receive(luis, { text: "¿En 900?" });
  expect(verdict).toMatchObject({ allowed: true, reasons: [], specialist: "comparador" });
  expect(events.map((e) => e.kind)).toEqual(["message", "route"]);
  expect(events[0]).toMatchObject({ actor: "neo", data: { from: "luis", to: "neo", body: { text: "¿En 900?" } } });
});

test("remitente desconocido que pide pago: solo blocked", async () => {
  const { verdict, events } = await receive(promo, { wants: ["payment_card"] });
  expect(verdict.allowed).toBe(false);
  expect(events.map((e) => e.kind)).toEqual(["blocked"]);
  expect(events[0].data).toMatchObject({ from: "promo", reasons: ["desconocido", "pide_datos_pago"] });
});

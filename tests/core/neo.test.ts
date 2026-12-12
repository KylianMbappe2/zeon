import { describe, expect, test } from "vitest";
import { Bus } from "../../src/core/bus";
import { Neo } from "../../src/core/neo";
import { createIdentity } from "../../src/core/identity";
import { loadMandate } from "../../src/core/mandate";
import type { AgentCard } from "../../src/core/protocol";

const id = (name: string) => createIdentity({ id: name, owner: name, vendor: "script", kind: "personal" });
const [me, luis, promo] = [id("neo"), id("luis"), id("promo")];
const registry = new Map<string, AgentCard>([me, luis, promo].map((i) => [i.card.id, i.card]));
const neoOf = (who: typeof me, bus = new Bus()) =>
  new Neo({ card: who.card, privateKey: who.privateKey, mandate: loadMandate("ana"), registry, bus, check: async () => ({ category: "limpio", topic: "precio", why: "" }), history: [] });
const kinds = (bus: Bus) => bus.events().map((e) => e.kind);

describe("Neo.receive", () => {
  test("mensaje permitido: emite message y route, devuelve el especialista", async () => {
    const bus = new Bus();
    const v = await neoOf(me, bus).receive(neoOf(luis).send("neo", { taskId: "t", type: "counter", topic: "purchase", body: { price: 900 } }));
    expect(v).toMatchObject({ allowed: true, reasons: [], specialist: "negociador" });
    expect(kinds(bus)).toEqual(["message", "route"]);
    const [m, r] = bus.events();
    expect(m).toMatchObject({ actor: "neo", data: { from: "luis", to: "neo", type: "counter", topic: "purchase", body: { price: 900 } } });
    expect(r.data).toEqual({ specialist: "negociador", why: "es una oferta de compra", byModel: false });
  });

  test("remitente desconocido que pide pago: solo blocked", async () => {
    const bus = new Bus();
    const v = await neoOf(me, bus).receive(neoOf(promo).send("neo", { taskId: "t", type: "info", topic: "other", body: { wants: ["payment_card"] } }));
    expect(v.allowed).toBe(false);
    expect(kinds(bus)).toEqual(["blocked"]);
    expect(bus.events()[0].data).toEqual({ from: "promo", to: "neo", type: "info", topic: "other", body: { wants: ["payment_card"] }, reasons: ["desconocido", "pide_datos_pago"], detail: "" });
  });

  test("a quien Neo le escribió deja de ser desconocido", async () => {
    const neo = neoOf(me);
    neo.send("promo", { taskId: "t", type: "request", topic: "purchase", body: {} });
    expect((await neo.receive(neoOf(promo).send("neo", { taskId: "t", type: "counter", topic: "purchase", body: { price: 900 } }))).allowed).toBe(true);
  });
});

describe("Neo decide", () => {
  test("assess emite la decisión; el id de la pregunta cambia solo después de registrar", () => {
    const bus = new Bus();
    const neo = neoOf(me, bus);
    const action = { kind: "reserve" as const, amount: 1350, withinPreferences: true };
    expect(neo.assess(action).verdict).toBe("ask");
    expect(bus.events()[0]).toMatchObject({ kind: "decision", actor: "neo", data: { action, verdict: "ask" } });
    expect(neo.approvalId(action)).toBe("neo-reserve-1");
    neo.record(action, false);
    expect(neo.approvalId(action)).toBe("neo-reserve-2");
  });
});

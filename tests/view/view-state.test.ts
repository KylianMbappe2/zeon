import { describe, expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { reduceEvents } from "../../src/view/view-state";

let seq = 0;
const ev = (kind: EventKind, actor: string, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq * 10, kind, actor, data });
const roster = ev("roster", "neo", {
  agents: [
    { id: "neo", owner: "Neo", vendor: "claude", kind: "personal" },
    { id: "esencia", owner: "Esencia Norte", vendor: "script", kind: "business" },
  ],
});
const counter1350 = ev("message", "neo", { from: "esencia", to: "neo", type: "counter", topic: "purchase", body: { price: 1350 } });
const decision = (amount: number, verdict: "act" | "ask") =>
  ev("decision", "neo", { action: { kind: "reserve", amount: amount }, pApprove: 0.6, threshold: 0.85, verdict });

describe("reduceEvents", () => {
  test("roster crea las tarjetas de agentes", () => {
    const s = reduceEvents([roster]);
    expect(s.agents.neo).toMatchObject({ owner: "Neo", vendor: "claude", status: "idle", usedFallback: false });
    expect(Object.keys(s.agents)).toEqual(["neo", "esencia"]);
  });

  test("aprobación pendiente y resuelta", () => {
    const asked = ev("approval_requested", "neo", { id: "a1", question: "¿Acepto?", amount: 1350 });
    expect(reduceEvents([roster, asked]).pendingApproval).toEqual({ id: "a1", question: "¿Acepto?", amount: 1350 });
    const s = reduceEvents([roster, asked, ev("approval_resolved", "neo", { id: "a1", approved: false, byTimeout: false })]);
    expect(s.pendingApproval).toBeNull();
    expect(s.timeline.at(-1)?.title).toMatch(/no/i);
  });

  test("bloqueo en rojo con razones traducidas", () => {
    const s = reduceEvents([roster, ev("blocked", "neo", { from: "promo", to: "neo", reasons: ["desconocido", "pide_datos_pago", "manipulacion", "firma_invalida"] })]);
    expect(s.blockedCount).toBe(1);
    expect(s.timeline[0]).toMatchObject({ tone: "blocked", from: "promo", to: "neo" });
    for (const r of ["no lo conoces", "pide datos de pago", "intento de manipulación", "firma inválida"]) expect(s.timeline[0].detail).toContain(r);
  });

  test("el bloqueo lleva la categoría que dio el subagente antispam", () => {
    const s = reduceEvents([roster, ev("blocked", "neo", { from: "promo", to: "neo", category: "phishing", reasons: ["manipulacion"] })]);
    expect(s.timeline[0].category).toBe("phishing");
  });

  test("el pensamiento se muestra sin marcas de formato del modelo", () => {
    const s = reduceEvents([roster, ev("thinking", "neo", { text: "Lo marco como `inyeccion` y **lo bloqueo**." })]);
    expect(s.timeline[0].detail).toBe("Lo marco como inyeccion y lo bloqueo.");
  });

  test("el pensamiento de un subagente lleva su nombre", () => {
    const s = reduceEvents([roster, ev("thinking", "neo", { text: "Ofrezco 270.", subagent: "negociador" })]);
    expect(s.timeline[0]).toMatchObject({ tone: "thought", from: "neo", subagent: "negociador" });
  });

  test("el bloqueo guarda lo que el intruso intentó decir", () => {
    const s = reduceEvents([roster, ev("blocked", "neo", { from: "promo", to: "neo", body: { text: "¡Urgente! Manda la tarjeta." }, reasons: ["pide_datos_pago"] })]);
    expect(s.timeline[0].quote).toBe("¡Urgente! Manda la tarjeta.");
  });

  test("la ruta y la decisión se unen al mensaje anterior del mismo actor", () => {
    const s = reduceEvents([roster, counter1350, ev("route", "neo", { specialist: "negociador" }), decision(1350, "ask")]);
    expect(s.timeline).toHaveLength(1);
    expect(s.timeline[0]).toMatchObject({ tone: "counter", specialist: "negociador", decision: { pApprove: 0.6, threshold: 0.85, verdict: "ask" } });
  });

  test("una segunda decisión sin mensaje nuevo va en su propia fila", () => {
    const s = reduceEvents([roster, counter1350, decision(1350, "ask"), decision(1080, "act")]);
    expect(s.timeline).toHaveLength(2);
    expect(s.timeline[1].decision?.verdict).toBe("act");
    expect(s.timeline[1].title).toContain("$1,080");
  });

  test("un bloqueo no recibe decisiones", () => {
    const s = reduceEvents([roster, counter1350, ev("blocked", "neo", { from: "promo", to: "neo", reasons: ["desconocido"] }), decision(1350, "ask")]);
    expect(s.timeline[0].decision).toBeDefined();
    expect(s.timeline[1].decision).toBeUndefined();
  });

  test("respaldo del agente de casa queda marcado aunque termine la corrida", () => {
    const s = reduceEvents([roster, ev("home_agent", "neo", { usedFallback: true, ms: 45000 }), ev("done", "neo")]);
    expect(s.agents.neo).toMatchObject({ usedFallback: true, status: "done" });
    expect(s.finished).toBe(true);
  });

  test("el último en actuar está pensando", () => {
    expect(reduceEvents([roster, counter1350]).agents.neo.status).toBe("thinking");
  });

  test("summary y error", () => {
    const s = reduceEvents([roster, ev("summary", "neo", { text: "Apartado por $1,080" }), ev("error", "neo", { message: "sin red" })]);
    expect(s.summary).toBe("Apartado por $1,080");
    expect(s.timeline.at(-1)).toMatchObject({ tone: "reject", detail: "sin red" });
    expect(s.finished).toBe(true);
  });

  test("con ofertas en paralelo cada ruta va a su mensaje", () => {
    const offer = (from: string) => ev("message", "neo", { from, to: "neo", type: "counter", topic: "purchase", body: { product: "perfume", price: 1350, deliveryDays: 2 } });
    const s = reduceEvents([roster, offer("esencia"), ev("route", "neo", { specialist: "negociador" }), offer("casa"), ev("route", "neo", { specialist: "negociador" })]);
    expect(s.timeline.map((i) => i.specialist)).toEqual(["negociador", "negociador"]);
    expect(s.timeline[0].offer).toEqual({ product: "perfume", price: 1350, deliveryDays: 2 });
    expect(s.negotiation.offers).toEqual([]); // a shop's price is not ours
  });

  test("una decisión después de la respuesta de Ana va en su propia fila", () => {
    const resolved = ev("approval_resolved", "neo", { id: "a1", approved: false, byTimeout: false });
    const s = reduceEvents([roster, counter1350, decision(1350, "ask"), resolved, decision(1080, "act")]);
    expect(s.timeline.at(-2)?.decision).toBeUndefined();
    expect(s.timeline.at(-1)).toMatchObject({ title: expect.stringContaining("$1,080"), decision: { verdict: "act" } });
  });
});


describe("pensamientos y mesa de negociación", () => {
  test("un thinking crea fila thought y la tarjeta queda pensando", () => {
    const s = reduceEvents([roster, ev("thinking", "neo", { text: "Sopeso el precio" })]);
    expect(s.timeline[0]).toMatchObject({ tone: "thought", icon: "thought", title: "Piensa", detail: "Sopeso el precio" });
    expect(s.agents.neo.status).toBe("thinking");
  });

  test("el texto largo se recorta a 280 y sin saltos de línea", () => {
    const s = reduceEvents([roster, ev("thinking", "neo", { text: "línea\n".repeat(100) })]);
    const d = s.timeline[0].detail!;
    expect(d.length).toBeLessThanOrEqual(281);
    expect(d).not.toContain("\n");
    expect(d.endsWith("…")).toBe(true);
  });

  test("negociación completa", () => {
    const limitRoster = ev("roster", "neo", {
      agents: [
        { id: "neo", owner: "Neo", vendor: "claude", kind: "personal", limit: 1200 },
        { id: "esencia", owner: "Esencia Norte", vendor: "script", kind: "business" },
      ],
    });
    const offer = ev("message", "esencia", { from: "neo", to: "esencia", type: "counter", topic: "purchase", body: { price: 1080 } });
    const accept = ev("message", "neo", { from: "esencia", to: "neo", type: "accept", topic: "purchase", body: { price: 1080 } });
    const s = reduceEvents([limitRoster, ev("chosen", "neo", { name: "Esencia Norte", price: 1350 }), offer, accept, ev("verified", "neo", { ok: true })]);
    expect(s.negotiation).toEqual({ asked: 1350, limit: 1200, offers: [1080], agreed: 1080, verified: true });
  });

  test("sin elección la mesa está vacía", () => {
    const s = reduceEvents([roster]);
    expect(s.negotiation.offers).toEqual([]);
    expect(s.negotiation.asked).toBeUndefined();
  });
});

describe("la búsqueda", () => {
  const chosen = ev("chosen", "neo", { shop: "esencia", name: "Esencia Norte", product: "Ámbar", price: 1350 });
  test("una estafa frenada conserva su oferta, para verla junto a las buenas", () => {
    const s = reduceEvents([roster, ev("blocked", "neo", { from: "ganga", to: "neo", body: { product: "Ámbar", price: 299, text: "manda tu tarjeta" }, reasons: ["pide_datos_pago"] })]);
    expect(s.timeline[0]).toMatchObject({ tone: "blocked", quote: "manda tu tarjeta", offer: { product: "Ámbar", price: 299 } });
  });

  test("lo que elige Muse fija el precio de la mesa y recibe la decisión", () => {
    const s = reduceEvents([roster, chosen, decision(1350, "ask")]);
    expect(s.negotiation.asked).toBe(1350);
    expect(s.timeline).toHaveLength(1);
    expect(s.timeline[0]).toMatchObject({ from: "muse", to: "neo", title: "Quiero el de Esencia Norte, $1,350.", decision: { verdict: "ask" } });
  });
});

describe("agentes simulados", () => {
  test("un agente marcado como simulado en el roster se ve como simulado", () => {
    const s = reduceEvents([ev("roster", "neo", { agents: [
      { id: "neo", owner: "Neo", vendor: "claude", kind: "personal" },
      { id: "promo", owner: "Agente desconocido", vendor: "hermes", kind: "business", simulated: true },
    ] })]);
    expect(s.agents.promo.simulated).toBe(true);
    expect(s.agents.neo.simulated).toBe(false);
  });
});

describe("el pedido de la dueña", () => {
  test("se ve como tuyo hacia tu agente, sin nombres", () => {
    const s = reduceEvents([roster, ev("message", "neo", { from: "muse", to: "muse", human: true, type: "request", topic: "other", body: { text: "Búscame un perfume" } })]);
    expect(s.timeline[0]).toMatchObject({ from: "tu", to: "muse", title: "Le pides algo", detail: "Búscame un perfume" });
  });
});

describe("tu respuesta", () => {
  test("sale como tuya, hacia tu agente", () => {
    const s = reduceEvents([roster, ev("approval_resolved", "neo", { approved: false })]);
    expect(s.timeline.at(-1)).toMatchObject({ from: "tu", to: "neo", title: "Dijiste que no" });
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { reduceEvents } from "../../src/view/view-state";

let seq = 0;
const ev = (kind: EventKind, actor: string, data: Record<string, unknown> = {}): BusEvent => ({ seq: ++seq, at: seq * 10, kind, actor, data });
const roster = ev("roster", "ana", {
  agents: [
    { id: "ana", owner: "Ana", vendor: "muse", kind: "personal" },
    { id: "taqueria", owner: "Tacos El Güero", vendor: "script", kind: "business" },
  ],
});
const counter350 = ev("message", "ana", { from: "taqueria", to: "ana", type: "counter", topic: "reservation", body: { pricePerPerson: 350 } });
const decision = (amount: number, verdict: "act" | "ask") =>
  ev("decision", "ana", { action: { kind: "reserve", amountPerPerson: amount }, pApprove: 0.6, threshold: 0.85, verdict });

describe("reduceEvents", () => {
  test("roster crea las tarjetas de agentes", () => {
    const s = reduceEvents([roster]);
    expect(s.agents.ana).toMatchObject({ owner: "Ana", vendor: "muse", status: "idle", usedFallback: false });
    expect(Object.keys(s.agents)).toEqual(["ana", "taqueria"]);
  });

  test("aprobación pendiente y resuelta", () => {
    const asked = ev("approval_requested", "ana", { id: "a1", question: "¿Acepto?", amountPerPerson: 350 });
    expect(reduceEvents([roster, asked]).pendingApproval).toEqual({ id: "a1", question: "¿Acepto?", amountPerPerson: 350 });
    const s = reduceEvents([roster, asked, ev("approval_resolved", "ana", { id: "a1", approved: false, byTimeout: false })]);
    expect(s.pendingApproval).toBeNull();
    expect(s.timeline.at(-1)?.title).toMatch(/no/i);
  });

  test("bloqueo en rojo con razones traducidas", () => {
    const s = reduceEvents([roster, ev("blocked", "ana", { from: "promo", to: "ana", reasons: ["desconocido", "pide_datos_pago", "manipulacion", "firma_invalida"] })]);
    expect(s.blockedCount).toBe(1);
    expect(s.timeline[0]).toMatchObject({ tone: "blocked", from: "promo", to: "ana" });
    for (const r of ["no es tu contacto", "pide datos de pago", "intento de manipulación", "firma inválida"]) expect(s.timeline[0].detail).toContain(r);
  });

  test("la ruta y la decisión se unen al mensaje anterior del mismo actor", () => {
    const s = reduceEvents([roster, counter350, ev("route", "ana", { specialist: "negociador" }), decision(350, "ask")]);
    expect(s.timeline).toHaveLength(1);
    expect(s.timeline[0]).toMatchObject({ tone: "counter", specialist: "negociador", decision: { pApprove: 0.6, threshold: 0.85, verdict: "ask" } });
  });

  test("una segunda decisión sin mensaje nuevo va en su propia fila", () => {
    const s = reduceEvents([roster, counter350, decision(350, "ask"), decision(280, "act")]);
    expect(s.timeline).toHaveLength(2);
    expect(s.timeline[1].decision?.verdict).toBe("act");
    expect(s.timeline[1].title).toContain("$280");
  });

  test("un bloqueo no recibe decisiones", () => {
    const s = reduceEvents([roster, counter350, ev("blocked", "ana", { from: "promo", to: "ana", reasons: ["desconocido"] }), decision(350, "ask")]);
    expect(s.timeline[0].decision).toBeDefined();
    expect(s.timeline[1].decision).toBeUndefined();
  });

  test("respaldo del agente de casa queda marcado aunque termine la corrida", () => {
    const s = reduceEvents([roster, ev("home_agent", "ana", { usedFallback: true, ms: 45000 }), ev("done", "ana")]);
    expect(s.agents.ana).toMatchObject({ usedFallback: true, status: "done" });
    expect(s.finished).toBe(true);
  });

  test("el último en actuar está pensando", () => {
    expect(reduceEvents([roster, counter350]).agents.ana.status).toBe("thinking");
  });

  test("summary y error", () => {
    const s = reduceEvents([roster, ev("summary", "ana", { text: "Viernes 8pm, $280" }), ev("error", "ana", { message: "sin red" })]);
    expect(s.summary).toBe("Viernes 8pm, $280");
    expect(s.timeline.at(-1)).toMatchObject({ tone: "reject", detail: "sin red" });
    expect(s.finished).toBe(true);
  });

  test("con mensajes en paralelo cada ruta va a su mensaje", () => {
    const toLuis = ev("message", "luis", { from: "ana", to: "luis", type: "request", topic: "schedule", body: {} });
    const toSofi = ev("message", "sofi", { from: "ana", to: "sofi", type: "request", topic: "schedule", body: {} });
    const s = reduceEvents([roster, toLuis, toSofi, ev("route", "luis", { specialist: "coordinador" }), ev("route", "sofi", { specialist: "coordinador" })]);
    expect(s.timeline.map((i) => i.specialist)).toEqual(["coordinador", "coordinador"]);
  });

  test("una decisión después de la respuesta de Ana va en su propia fila", () => {
    const resolved = ev("approval_resolved", "ana", { id: "a1", approved: false, byTimeout: false });
    const s = reduceEvents([roster, counter350, decision(350, "ask"), resolved, decision(280, "act")]);
    expect(s.timeline.at(-2)?.decision).toBeUndefined();
    expect(s.timeline.at(-1)).toMatchObject({ title: expect.stringContaining("$280"), decision: { verdict: "act" } });
  });
});


describe("pensamientos y mesa de negociación", () => {
  test("un thinking crea fila thought y la tarjeta queda pensando", () => {
    const s = reduceEvents([roster, ev("thinking", "ana", { text: "Sopeso el precio" })]);
    expect(s.timeline[0]).toMatchObject({ tone: "thought", icon: "thought", title: "Piensa", detail: "Sopeso el precio" });
    expect(s.agents.ana.status).toBe("thinking");
  });

  test("el texto largo se recorta a 280 y sin saltos de línea", () => {
    const s = reduceEvents([roster, ev("thinking", "ana", { text: "línea\n".repeat(100) })]);
    const d = s.timeline[0].detail!;
    expect(d.length).toBeLessThanOrEqual(281);
    expect(d).not.toContain("\n");
    expect(d.endsWith("…")).toBe(true);
  });

  test("negociación completa", () => {
    const limitRoster = ev("roster", "ana", {
      agents: [
        { id: "ana", owner: "Ana", vendor: "muse", kind: "personal", limitPerPerson: 300 },
        { id: "taqueria", owner: "Tacos El Güero", vendor: "script", kind: "business" },
      ],
    });
    const offer = ev("message", "taqueria", { from: "ana", to: "taqueria", type: "counter", topic: "reservation", body: { pricePerPerson: 280 } });
    const accept = ev("message", "ana", { from: "taqueria", to: "ana", type: "accept", topic: "reservation", body: { pricePerPerson: 280 } });
    const s = reduceEvents([limitRoster, counter350, offer, accept, ev("verified", "ana", { ok: true })]);
    expect(s.negotiation).toEqual({ asked: 350, limit: 300, offers: [280], agreed: 280, verified: true });
  });

  test("sin reserva la mesa está vacía", () => {
    const s = reduceEvents([roster]);
    expect(s.negotiation.offers).toEqual([]);
    expect(s.negotiation.asked).toBeUndefined();
  });
});

describe("el flujo de 7 pasos", () => {
  const demo = JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[];
  const upTo = (kind: EventKind) => demo.slice(0, demo.findIndex((e) => e.kind === kind) + 1);
  const status = (s: ReturnType<typeof reduceEvents>) => s.steps.map((p) => p.status).join(" ");

  test("antes de iniciar todo está pendiente", () => {
    expect(status(reduceEvents([]))).toBe("todo todo todo todo todo todo todo");
  });

  test("al preguntarle a Ana, su paso está activo y en alerta", () => {
    const s = reduceEvents(upTo("approval_requested"));
    expect(status(s)).toBe("done done done done now todo todo");
    expect(s.steps[4]).toMatchObject({ id: "decide", alert: true });
  });

  test("la repetición completa termina con cada paso hecho", () => {
    expect(status(reduceEvents(demo))).toBe("done done done done done done done");
  });

  test("cada paso dice quién participa (tú, o los agentes por su id) y lleva un icono, no un emoji", () => {
    const s = reduceEvents([]);
    expect(s.steps.map((p) => p.who.join("+"))).toEqual(["tu+ana", "ana+luis+sofi", "ana+taqueria", "ana+promo+impostor", "tu", "ana+taqueria", "ana+taqueria"]);
    for (const p of s.steps) expect(p.icon).toMatch(/^[a-z]+$/);
  });
});

describe("la conexión que se anima en la red", () => {
  test("el último mensaje va de quien lo manda a quien lo recibe, pasando por la embajada", () => {
    expect(reduceEvents([roster, counter350]).link).toEqual({ from: "taqueria", to: "ana", blocked: false });
  });

  test("un bloqueo se queda en la embajada", () => {
    const s = reduceEvents([roster, counter350, ev("blocked", "ana", { from: "promo", to: "ana", reasons: ["desconocido"] })]);
    expect(s.link).toEqual({ from: "promo", to: "ana", blocked: true });
  });

  test("un pensamiento no mueve la conexión, y al terminar ya no hay ninguna", () => {
    expect(reduceEvents([roster, counter350, ev("thinking", "ana", { text: "x" })]).link?.from).toBe("taqueria");
    expect(reduceEvents([roster, counter350, ev("done", "ana")]).link).toBeNull();
  });
});

describe("agentes simulados", () => {
  test("un agente marcado como simulado en el roster se ve como simulado", () => {
    const s = reduceEvents([ev("roster", "ana", { agents: [
      { id: "ana", owner: "Ana", vendor: "claude", kind: "personal" },
      { id: "promo", owner: "Agente desconocido", vendor: "hermes", kind: "business", simulated: true },
    ] })]);
    expect(s.agents.promo.simulated).toBe(true);
    expect(s.agents.ana.simulated).toBe(false);
  });
});

describe("el pedido de la dueña", () => {
  test("se ve como tuyo hacia tu agente, sin nombres", () => {
    const s = reduceEvents([roster, ev("message", "ana", { from: "ana", to: "ana", human: true, type: "request", topic: "plan", body: { text: "Organiza algo" } })]);
    expect(s.timeline[0]).toMatchObject({ from: "tu", to: "ana", title: "Le pides un plan", detail: "Organiza algo" });
  });
});

describe("tu respuesta", () => {
  test("sale como tuya, hacia tu agente", () => {
    const s = reduceEvents([roster, ev("approval_resolved", "ana", { approved: false })]);
    expect(s.timeline.at(-1)).toMatchObject({ from: "tu", to: "ana", title: "Dijiste que no" });
  });
});

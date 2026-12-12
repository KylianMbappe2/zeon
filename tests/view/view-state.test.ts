import { describe, expect, test } from "vitest";
import type { BusEvent, EventKind } from "../../src/core/bus";
import { reduceEvents } from "../../src/view/view-state";

let seq = 0;
const ev = (kind: EventKind, data: Record<string, unknown> = {}, actor = "neo"): BusEvent => ({ seq: ++seq, at: seq, kind, actor, data });
const roster = ev("roster", { agents: [{ id: "neo", owner: "Neo", vendor: "claude" }, { id: "muse", owner: "Tu Muse", vendor: "muse", simulated: true }, { id: "hermes", owner: "OfertaMax", vendor: "hermes" }] });
const last = (...events: BusEvent[]) => reduceEvents([roster, ...events]).timeline.at(-1);

describe("reduceEvents", () => {
  test("el elenco dice quién es simulado", () => {
    const { agents } = reduceEvents([roster]);
    expect([agents.muse.simulated, agents.hermes.simulated]).toEqual([true, false]);
  });

  test("tu mensaje sale de ti", () => {
    expect(last(ev("message", { from: "muse", to: "muse", human: true, body: { text: "Busca un perfume" } }))).toMatchObject({ from: "tu", to: "muse", title: "Busca un perfume" });
  });

  test("la búsqueda despierta a Hermes", () => {
    expect(reduceEvents([roster]).searched).toBe(false);
    expect(reduceEvents([roster, ev("search", { product: "x" }, "muse")]).searched).toBe(true);
  });

  test("un resultado limpio pasa y uno descartado dice por qué", () => {
    const item = { title: "Perfume", store: "Sears", price: 650, url: "https://www.sears.com.mx/p" };
    expect(last(ev("listing", item))).toMatchObject({ tone: "accept", from: "muse", listing: item });
    expect(last(ev("listing", { ...item, reason: "otra_cosa" }))).toMatchObject({ tone: "blocked", listing: { reason: "no es lo que pediste" } });
  });

  test("solo el spam frenado cuenta como bloqueo, con su texto y la etiqueta bien escrita", () => {
    const s = reduceEvents([roster, ev("listing", { title: "x", store: "y", price: null, url: "", reason: "otra_cosa" }), ev("blocked", { from: "hermes", to: "neo", body: { text: "¡Gratis!" }, reasons: ["desconocido", "manipulacion"], category: "suplantacion" })]);
    expect(s.blockedCount).toBe(1);
    expect(s.timeline.at(-1)).toMatchObject({ tone: "blocked", from: "hermes", quote: "¡Gratis!", category: "suplantación", detail: "no lo conoces · intento de manipulación" });
  });

  test("la negociación: de dónde partió el precio, dónde va y si se cerró", () => {
    const said = (from: string, to: string, price: number) => ev("message", { from, to, body: { price, text: "x" } });
    const steps = [roster, ev("negotiation", { with: "bazar", price: 1990 }), said("neo", "bazar", 1620), said("bazar", "neo", 1850)];
    expect(reduceEvents(steps).negotiation).toEqual({ with: "bazar", start: 1990, price: 1850, closed: false });
    expect(reduceEvents([...steps, ev("deal", { store: "Bazar Demo", price: 1850 })]).negotiation?.closed).toBe(true);
  });

  test("la pregunta queda pendiente hasta la respuesta; el silencio se distingue de un no", () => {
    const ask = ev("approval_requested", { id: "a1", question: "¿Te paso el link?" });
    expect(reduceEvents([roster, ask]).pendingApproval).toEqual({ id: "a1", question: "¿Te paso el link?", yes: "Sí, pásame el link" });
    const s = reduceEvents([roster, ask, ev("approval_resolved", { id: "a1", approved: true, byTimeout: false })]);
    expect(s.pendingApproval).toBeNull();
    expect(s.timeline.at(-1)).toMatchObject({ from: "tu", title: "Sí, pásame el link" });
    expect(last(ask, ev("approval_resolved", { id: "a1", approved: false, byTimeout: true }))?.title).toMatch(/Sin respuesta/);
  });

  test("el link entregado lleva su precio, o avisa que no se ve", () => {
    const link = { title: "Perfume", store: "Sears", price: 1650 as number | null, url: "https://www.sears.com.mx/p" };
    expect(last(ev("link", link))).toMatchObject({ title: "Aquí está, limpio: Sears, $1,650.", link });
    expect(last(ev("link", { ...link, price: null }))?.title).toContain("no se ve desde aquí");
    expect(last(ev("link", link), ev("link", link))?.title).toBe("");
  });

  test("el pensamiento se limpia de marcas y se corta", () => {
    expect(last(ev("thinking", { text: "**Busco** `esto`\nya" }, "muse"))).toMatchObject({ tone: "thought", title: "Busco esto ya" });
    expect(last(ev("thinking", { text: "a".repeat(400) }, "muse"))?.title).toHaveLength(281);
  });

  test("respaldo, resumen, error y fin", () => {
    const s = reduceEvents([roster, ev("home_agent", { usedFallback: true }, "hermes"), ev("summary", { text: "Listo." }), ev("done")]);
    expect([s.agents.hermes.usedFallback, s.agents.muse.usedFallback, s.summary, s.finished]).toEqual([true, false, "Listo.", true]);
    const failed = reduceEvents([roster, ev("error", { message: "sin red" })]);
    expect(failed.finished).toBe(true);
    expect(failed.timeline.at(-1)).toMatchObject({ tone: "reject", detail: "sin red" });
  });
});

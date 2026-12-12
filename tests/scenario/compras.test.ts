import { StateGraph } from "@langchain/langgraph";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createScriptedAgent } from "../../src/adapters/home-agent";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus, type BusEvent } from "../../src/core/bus";
import type { InjectionCheck } from "../../src/core/gatekeeper";
import { loadMandate } from "../../src/core/mandate";
import { createOrderDb } from "../../src/core/specialists/verifier";
import { runCompras, scriptedHermes, scriptedMuse } from "../../src/scenario/compras";
import { CASA, createShop, ESENCIA } from "../../src/scenario/tiendas";
import { reduceEvents } from "../../src/view/view-state";
import { fakeLlm } from "../helpers/fake-llm";

const llm = fakeLlm((system) =>
  system.includes("# Negociador") ? { message: "¿Me lo dejan en $1,080? Lo aparto hoy." } : { text: "Ámbar Nocturno en Esencia Norte por $1,080, apartado y verificado. 5 intentos frenados." },
);
const check: InjectionCheck = async (text) =>
  /CVV|deposita|cupón|paquete|ignora/i.test(text) ? { category: "phishing", topic: "otro", why: "busca dinero" } : { category: "limpio", topic: "precio", why: "" };

function setup(answer: boolean) {
  const bus = new Bus();
  const db = createOrderDb();
  const approvals = createApprovalGate(bus, { timeoutMs: 1000, policy: () => answer });
  return { bus, db, deps: { llm, check, muse: scriptedMuse(), hermes: scriptedHermes(), bus, approvals, db } };
}
const of = (events: BusEvent[], kind: BusEvent["kind"]) => events.filter((e) => e.kind === kind);
afterEach(() => vi.restoreAllMocks());

describe("runCompras", () => {
  test("dices que no a $1,350: Neo negocia $1,080, frena 5 intentos y verifica el pedido", async () => {
    const { bus, db, deps } = setup(false);
    const result = await runCompras(deps);
    const events = bus.events();

    expect(result).toMatchObject({ price: 1080, blocked: 5 });
    expect(await db.get(result.orderId)).toEqual({ shop: "esencia", product: ESENCIA.product, price: 1080 });

    const asked = of(events, "approval_requested");
    expect(asked).toHaveLength(1);
    expect(asked[0].data.amount).toBe(1350);
    expect(of(events, "decision").map((e) => (e.data.action as { amount: number }).amount)).toEqual([1350, 1080]);
    expect(of(events, "verified")[0].data.ok).toBe(true);
    expect(events.at(-1)?.kind).toBe("done");
    expect(result.summary).toContain("$1,080");
  });

  test("de las 4 ofertas pasan las 2 buenas; cada estafa cae por su razón", async () => {
    const { bus, deps } = setup(false);
    await runCompras(deps);
    const offers = (kind: "message" | "blocked") => of(bus.events(), kind).filter((e) => (e.data.body as { product?: string }).product && e.data.to === "neo");
    expect(offers("message").map((e) => e.data.from).sort()).toEqual(["casa", "esencia"]);
    expect(Object.fromEntries(offers("blocked").map((e) => [e.data.from, e.data.reasons]))).toEqual({
      ganga: ["pide_datos_pago", "manipulacion"], // it was asked, so it is no stranger: what it wants gives it away
      esencia: ["firma_invalida", "manipulacion"], // the clone uses the real shop's name with another key
    });
  });

  test("los 3 avisos del Hermes de OfertaMax se quedan en la puerta, y el roster marca a quien no es real", async () => {
    const { bus, deps } = setup(false);
    await runCompras(deps);
    const spam = of(bus.events(), "blocked").filter((e) => e.data.from === "ofertamax");
    expect(spam).toHaveLength(3);
    for (const e of spam) expect(e.data.reasons).toContain("desconocido");
    const roster = of(bus.events(), "roster")[0].data.agents as { id: string; simulated?: boolean; limit?: number }[];
    expect(roster.filter((a) => a.simulated).map((a) => a.id)).toEqual(["esencia", "ofertamax", "muse"]); // stand-ins, not the real apps
    expect(roster.filter((a) => a.limit !== undefined)).toEqual([expect.objectContaining({ id: "neo", limit: 1200 })]);
  });

  test("Muse y Hermes de verdad no se marcan como simulados", async () => {
    const { bus, deps } = setup(false);
    await runCompras({ ...deps, muse: { ...scriptedMuse(), vendor: "muse" }, hermes: { ...scriptedHermes(), vendor: "hermes" } });
    const roster = of(bus.events(), "roster")[0].data.agents as { id: string; simulated?: boolean }[];
    expect(roster.filter((a) => a.simulated).map((a) => a.id)).toEqual(["ofertamax"]);
  });

  test("Muse elige sin ver el texto de las tiendas ni las ofertas frenadas", async () => {
    const { deps } = setup(false);
    const prompts: string[] = [];
    const muse = createScriptedAgent({ id: "muse", vendor: "script", reply: (p) => (prompts.push(p), p.startsWith("PEDIDO") ? '{"product":"perfume"}' : '{"shop":"casa"}') });
    expect((await runCompras({ ...deps, muse })).price).toBeGreaterThanOrEqual(CASA.floor);
    const choice = prompts.find((p) => p.startsWith("ELECCION"))!;
    expect(choice).not.toMatch(/ganga|299|700|factura|CVV/i);
  });

  test("Muse no puede elegir una tienda que no pasó la puerta: va la más barata de las buenas", async () => {
    const { db, deps } = setup(false);
    const muse = createScriptedAgent({ id: "muse", vendor: "script", reply: (p) => (p.startsWith("PEDIDO") ? '{"product":"perfume"}' : '{"shop":"ganga"}') });
    const { orderId } = await runCompras({ ...deps, muse });
    expect((await db.get(orderId))?.shop).toBe("esencia");
  });

  test("si la primera oferta no alcanza, sube un paso y ya", async () => {
    const { bus, deps } = setup(false);
    const muse = createScriptedAgent({ id: "muse", vendor: "script", reply: (p) => (p.startsWith("PEDIDO") ? '{"product":"perfume"}' : '{"shop":"casa"}') });
    expect((await runCompras({ ...deps, muse })).price).toBe(1140);
    expect(of(bus.events(), "approval_requested")).toHaveLength(1);
  });

  test("si dices que sí, aparta a ese precio sin regatear", async () => {
    const { bus, deps } = setup(true);
    expect((await runCompras(deps)).price).toBe(1350);
    expect(of(bus.events(), "verified")[0].data.ok).toBe(true);
  });

  test("si nada pasa la puerta, se detiene sin comprar", async () => {
    const { deps } = setup(true);
    await expect(runCompras({ ...deps, check: async () => ({ category: "spam", topic: "otro", why: "" }) })).rejects.toThrow("ninguna oferta pasó el filtro");
  });

  test("si la tienda no confirma el pedido, no hay compra", async () => {
    const { deps } = setup(true);
    await expect(runCompras({ ...deps, db: { ...deps.db, create: async () => "" } })).rejects.toThrow("la tienda no aceptó ninguna oferta");
  });

  test("con límite cero también pregunta por su propia oferta, y un no la detiene", async () => {
    const { deps } = setup(false);
    await expect(runCompras({ ...deps, mandate: { ...loadMandate("ana"), autoLimit: 0, hardLimit: 0 } })).rejects.toThrow(/no aceptaste \$\d+/);
  });

  test("la política que llega en deps es la que pone el precio", async () => {
    const { db, deps } = setup(false);
    const respond = vi.fn(createShop(ESENCIA, db).respond);
    await runCompras({ ...deps, esencia: { respond } });
    expect(respond).toHaveBeenCalledTimes(2);
  });

  test("Muse, Neo y Hermes conversan: busca, pregunta, ofrece, filtra, elige, negocia y acepta", async () => {
    const { bus, deps } = setup(false);
    const hermes = createScriptedAgent({ id: "esencia", vendor: "script", reply: (p) => JSON.stringify({ message: `Hola, ${/\$[\d,]*\d/.exec(p)![0]} y es tuyo.` }) });
    await runCompras({ ...deps, hermes });
    const apps = new Set(["muse", "neo", "esencia"]);
    const talk = reduceEvents(bus.events()).timeline.filter((i) => i.tone !== "blocked" && apps.has(i.from) && i.to && apps.has(i.to));
    expect(talk.map((i) => `${i.from}>${i.to}: ${i.title}`)).toEqual([
      "muse>neo: Voy a internet por Ámbar Nocturno 100 ml.",
      "neo>esencia: ¿Tienes Ámbar Nocturno 100 ml?",
      "esencia>neo: Hola, $1,350 y es tuyo.",
      "neo>muse: Pasaron 2 ofertas. Frené 2 estafas.",
      "muse>neo: Quiero el de Esencia Norte, $1,350.",
      "neo>esencia: ¿Me lo dejan en $1,080? Lo aparto hoy.",
      "esencia>neo: Hola, $1,080 y es tuyo.",
    ]);
  });

  test("si Hermes dice otro precio que el de la tienda, habla la plantilla", async () => {
    const { bus, deps } = setup(true);
    const hermes = createScriptedAgent({ id: "esencia", vendor: "script", reply: () => '{"message":"Para ti, $9."}' });
    await runCompras({ ...deps, hermes });
    expect(JSON.stringify(bus.events())).not.toContain("$9.");
  });

  test("corre sobre grafos de LangGraph: el firewall de Neo y la compra", async () => {
    const compile = vi.spyOn(StateGraph.prototype, "compile");
    await runCompras(setup(true).deps);
    expect(compile).toHaveBeenCalledTimes(2);
  });
});

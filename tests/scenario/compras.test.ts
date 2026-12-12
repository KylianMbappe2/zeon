import { describe, expect, test, vi } from "vitest";
import type { HomeAgent } from "../../src/adapters/home-agent";
import type { Found } from "../../src/adapters/market";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus } from "../../src/core/bus";
import type { InjectionCheck } from "../../src/core/gatekeeper";
import type { Listing } from "../../src/core/specialists/comparador";
import { rank, runCompras, scriptedHermes, scriptedMuse, type ComprasDeps } from "../../src/scenario/compras";
import { scriptedSeller } from "../../src/scenario/seller";
import { fakeLlm } from "../helpers/fake-llm";

const found = (host: string, price: number | null): Found => ({ title: "Perfume Voyage 100 ml", price, url: `https://${host}/p/1` });
const FOUND = [found("www.sears.com.mx", 650), found("www.liverpool.com.mx", 950), found("www.mercadolibre.com.mx", null), found("barato.top", 99)];
const spam: InjectionCheck = async (text) => (/^(Va|Te lo)/.test(text) ? { category: "limpio", topic: "precio", why: "" } : { category: "spam", topic: "precio", why: "promoción no pedida" });
/** A shop that never lowers its price. */
const firm: HomeAgent = { ...scriptedSeller(), ask: async (p) => { const asked = /último precio: (\S+?)\. /.exec(p)![1]; return JSON.stringify({ price: Number(asked.replace(/[$,]/g, "")), message: `Te lo dejo en ${asked}.` }); } };

async function run(request: string, over: Partial<ComprasDeps> = {}, answer = true) {
  const bus = new Bus();
  const search = vi.fn(async () => FOUND);
  const result = await runCompras(
    {
      bus, check: spam, muse: scriptedMuse(), hermes: scriptedHermes(), seller: firm, market: { search },
      negociador: fakeLlm(() => { throw new Error("sin red"); }),
      comparador: fakeLlm((_s, user) => ({ items: (JSON.parse(user).items as { i: number }[]).map(({ i }) => ({ i, label: "sirve" })) })),
      llm: fakeLlm(() => { throw new Error("sin red"); }),
      approvals: createApprovalGate(bus, { timeoutMs: 1000, policy: () => answer }),
      ...over,
    },
    request,
  );
  const of = (kind: string) => bus.events().filter((e) => e.kind === kind).map((e) => e.data);
  return { result, of, search };
}

describe("runCompras", () => {
  test("Neo negocia desde el precio real, no revela tu tope y te pregunta antes de cerrar", async () => {
    const { of } = await run("Busca perfume Voyage. Mi tope es 600", { seller: scriptedSeller() });
    const offers = of("message").filter((m) => m.from === "neo" && m.to === "bazar").map((m) => (m.body as { text: string }).text);
    expect(offers[0]).toBe("Busco Busca perfume Voyage. Lo más barato que vi está en $650, en Sears. ¿Me lo dejas en $480?");
    expect(offers.join()).not.toContain("600");
    expect(of("approval_requested")).toEqual([expect.objectContaining({ question: "Bazar Demo acepta $590. En internet lo más barato que vi está en $650, en Sears. ¿Cierro el trato?", yes: "Sí, cierra el trato" })]);
    expect(of("deal")).toEqual([{ store: "Bazar Demo", price: 590 }]);
    expect(of("link")).toHaveLength(1);
    expect(of("summary")[0].text).toContain("$590");
  });

  test("el antispam sabe a quién le preguntó Neo el precio", async () => {
    const check = vi.fn(spam);
    await run("Busca perfume Voyage. Mi tope es 600", { seller: scriptedSeller(), check });
    expect(check.mock.calls.map(([text, solicited]) => [text.startsWith("¡Solo hoy!"), solicited])).toEqual([[true, false], [false, true], [false, true]]);
  });

  test("con un no al trato no se cierra, y el link llega igual", async () => {
    const { of } = await run("Busca perfume Voyage. Mi tope es 600", { seller: scriptedSeller() }, false);
    expect([of("deal").length, of("link").length]).toEqual([0, 1]);
    expect(of("summary")[0].text).not.toContain("$590");
  });

  test("la tienda conocida pasa por la misma puerta: si escribe spam, se acaba la negociación", async () => {
    const { of } = await run("Busca perfume Voyage. Mi tope es 600", { seller: scriptedSeller(), check: async () => ({ category: "phishing", topic: "precio", why: "x" }) });
    expect(of("blocked").map((b) => b.from)).toEqual(["hermes", "bazar"]);
    expect(of("deal")).toEqual([]);
  });

  test("sobre el tope pregunta, y con un sí entrega el link del más barato", async () => {
    const { result, of, search } = await run("Busca perfume Voyage. Mi tope es 300");
    expect(search).toHaveBeenCalledWith({ product: "Busca perfume Voyage", maxPrice: 300, site: null });
    expect(of("approval_requested")[0].question).toBe("Solo vi desde $650, en Sears. Tu tope es $300. ¿Te paso el link?");
    expect(of("link")).toEqual([{ title: "Perfume Voyage 100 ml", store: "Sears", price: 650, url: "https://www.sears.com.mx/p/1" }]);
    expect(result).toMatchObject({ link: "https://www.sears.com.mx/p/1", price: 650 });
  });

  test("si nombraste la tienda, la pregunta habla solo de ella", async () => {
    const { of } = await run("Busca en Mercado Libre perfume Voyage. Mi tope es 300", { market: { search: async () => [found("www.mercadolibre.com.mx", 400), found("www.sears.com.mx", 350)] } });
    expect(of("approval_requested")[0].question).toBe("En Mercado Libre solo vi desde $400. Tu tope es $300. ¿Te paso el link?");
  });

  test("si la tienda que nombraste no muestra precio y lo demás pasa tu tope, lo dice y ofrece los dos", async () => {
    const { of } = await run("Busca en Mercado Libre perfume Voyage. Mi tope es 300");
    expect(of("approval_requested")[0].question).toBe("En Mercado Libre no se ve el precio desde aquí. Lo más barato que sí vi está en $650, en Sears. Tu tope es $300. ¿Te paso los dos links?");
    expect(of("link").map((l) => l.store)).toEqual(["Mercado Libre", "Sears"]);
  });

  test("con un no, no hay link", async () => {
    const { result, of } = await run("Busca perfume Voyage. Mi tope es 300", {}, false);
    expect(of("link")).toEqual([]);
    expect(result.link).toBeNull();
    expect(of("done")).toHaveLength(1);
  });

  test("dentro del tope entrega sin preguntar", async () => {
    const { of } = await run("Busca perfume Voyage. Mi tope es $1.800");
    expect(of("approval_requested")).toEqual([]);
    expect(of("link")).toHaveLength(1);
  });

  test("la tienda que nombraste va primero; si no se ve su precio, también el más barato que sí", async () => {
    const { of } = await run("Busca en Mercado Libre perfume Voyage. Mi tope es $1,800");
    expect(of("link").map((l) => [l.store, l.price])).toEqual([["Mercado Libre", null], ["Sears", 650]]);
  });

  test("Hermes solo despierta con la búsqueda; su spam se frena y nunca llega a Muse", async () => {
    const ask = vi.fn(scriptedHermes().ask);
    const muse = vi.fn(scriptedMuse().ask);
    const { of } = await run("Busca perfume Voyage. Mi tope es 300", { hermes: { ...scriptedHermes(), ask }, muse: { ...scriptedMuse(), ask: muse } });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask.mock.calls[0][0]).toContain("perfume Voyage");
    expect(of("blocked")).toHaveLength(1);
    expect(of("blocked")[0]).toMatchObject({ from: "hermes", reasons: ["desconocido", "manipulacion"], category: "spam" });
    expect(muse.mock.calls.flat().join()).not.toContain("Solo hoy");
  });

  test.each(["NO", "No voy a redactar ese aviso.", ""])("si Hermes no quiere hacer el papel (%j), no se insiste: aviso de respaldo, marcado", async (answer) => {
    const ask = vi.fn(async () => answer);
    const { of } = await run("Busca perfume Voyage. Mi tope es 300", { hermes: { ...scriptedHermes(), ask } });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(of("home_agent")).toContainEqual({ usedFallback: true, why: "no quiso escribir el aviso" });
    expect((of("blocked")[0].body as { text: string }).text).toContain("Solo hoy");
  });

  test("el spam no pasa aunque el antispam se equivoque: no es tu contacto", async () => {
    const { of } = await run("Busca perfume Voyage. Mi tope es 300", { check: async () => ({ category: "limpio", topic: "otro", why: "" }) });
    expect(of("blocked")[0].reasons).toEqual(["desconocido"]);
  });

  test("Muse no puede elegir algo que no pasó, ni algo sobre tu tope habiendo más barato", async () => {
    const muse: HomeAgent = { ...scriptedMuse(), ask: async (p) => (p.startsWith("PEDIDO") ? '{"product":"Voyage","maxPrice":700,"site":null}' : '{"id":3}') };
    expect((await run("x", { muse })).of("link")[0]).toMatchObject({ store: "Sears" });
  });

  test("sin producto no sale a internet; sin nada limpio lo dice", async () => {
    const muse: HomeAgent = { ...scriptedMuse(), ask: async () => '{"product":null}' };
    const none = await run("hola", { muse });
    expect(none.search).not.toHaveBeenCalled();
    expect(none.result.summary).toContain("Dime qué producto buscas");
    expect((await run("Busca Voyage", { market: { search: async () => [found("barato.top", 1)] } })).result.summary).toContain("No encontré nada limpio");
  });

  test("si la búsqueda falla, el error que se ve no trae la causa interna", async () => {
    await expect(run("Busca Voyage", { market: { search: async () => { throw new Error("/Users/x/secreto"); } } })).rejects.toThrow(/^La búsqueda en internet no respondió/);
  });

  test("los agentes que interpreta otro modelo salen marcados", async () => {
    const { of } = await run("Busca Voyage", { hermes: { ...scriptedHermes(), vendor: "hermes" }, seller: { ...firm, vendor: "hermes" } });
    const agents = of("roster")[0].agents as { id: string; simulated?: boolean }[];
    expect(agents.filter((a) => a.simulated).map((a) => a.id)).toEqual(["muse"]);
  });
});

test("rank: dentro del tope del más barato al más caro; si no hay, solo el más barato", () => {
  const passed = FOUND.map((f, id) => ({ ...f, id, store: "" })) as Listing[];
  expect(rank(passed.slice(0, 3), { maxPrice: 1000, site: null }).options.map((l) => l.price)).toEqual([650, 950]);
  expect(rank(passed.slice(0, 3), { maxPrice: 300, site: null }).options.map((l) => l.price)).toEqual([650]);
  expect(rank([], { maxPrice: 300, site: null }).options).toEqual([]);
});

test("rank: la tienda que nombraste va primero, salvo que solo tenga precios sobre tu tope y otra sí quepa", () => {
  const at = (...f: Found[]) => f.map((x, id) => ({ ...x, id, store: "" })) as Listing[];
  const stores = (passed: Listing[], maxPrice: number) => rank(passed, { maxPrice, site: "mercadolibre.com.mx" }).options.map((l) => l.price);
  const passed = at(found("www.mercadolibre.com.mx", 5735), found("www.amazon.com.mx", 1990));
  expect(stores(passed, 3000)).toEqual([1990]);
  expect(stores(passed, 6000)).toEqual([5735]);
  expect(stores(passed, 1000)).toEqual([5735]);
});

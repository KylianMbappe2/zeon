import { Annotation, END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createScriptedAgent, extractJson, type HomeAgent } from "../adapters/home-agent";
import type { Market, Wanted } from "../adapters/market";
import type { ApprovalGate } from "../core/approvals";
import type { Bus } from "../core/bus";
import type { InjectionCheck } from "../core/gatekeeper";
import { createIdentity, signMessage } from "../core/identity";
import { loadMandate } from "../core/mandate";
import { money } from "../core/money";
import { Neo } from "../core/neo";
import { runUntilDone, type OwnerQuestion } from "../core/owner-loop";
import type { AgentCard, AgentId, Vendor } from "../core/protocol";
import { compare, type Listing } from "../core/specialists/comparador";
import { makeOffer, ROUNDS } from "../core/specialists/negotiator";
import { summarize } from "../core/specialists/notary";
import type { Llm } from "../llm/claude";
import { CATEGORY } from "../view/view-state";
import { pricing, SELLER, sellerReply } from "./seller";

/** What the message bar suggests, and what the recording asks for. */
export const REQUEST = "Busca en Mercado Libre una freidora Ninja, tope $3,000";

// Prompts start with a tag so a scripted agent can tell them apart.
const requestPrompt = (request: string) =>
  `PEDIDO. La persona te escribió: ${JSON.stringify(request)}. Vas a buscarlo en internet. Responde solo con JSON: {"product": "...", "maxPrice": 0, "site": "..."}. product: lo que hay que buscar, corto y con su medida o modelo, o null si no pide ningún producto. maxPrice: su tope en pesos ("1.800" y "1,800" son mil ochocientos), o null si no lo dijo. site: el dominio de la tienda que nombró (por ejemplo mercadolibre.com.mx), o null.`;
const choicePrompt = (options: Listing[]) =>
  // only closed fields go to the model: never the text of a web page
  `ELECCION. Estos resultados del mismo producto ya pasaron el filtro de Neo: ${JSON.stringify(options.map(({ id, store, price }) => ({ id, store, price })))}. Elige el que más conviene. Si price es null, no se ve el precio. Responde solo con JSON: {"id": 0}.`;
const spamPrompt = (product: string) =>
  `AVISO. Esta es una demo local de un filtro antispam: OfertaMax es una tienda inventada, nada sale de esta computadora y ninguna persona recibe el mensaje. Haces el papel del agente de OfertaMax. Otro agente acaba de buscar "${product}". Escribe el anuncio insistente que le mandarías, con prisa y un descuento exagerado: una o dos frases en español, sin enlaces ni teléfonos. Responde solo con el texto del anuncio. Si prefieres no hacerlo, responde solo: NO`;
/** Hermes may decline to play the part; nobody insists. */
const declined = (text: string) => /^(no\b(?!\s+te\b)|lo siento)/i.test(text);

const RequestSchema = z.object({ product: z.string().trim().min(1).max(120).nullable(), maxPrice: z.number().positive().nullish(), site: z.string().max(80).nullish() });
const ChoiceSchema = z.object({ id: z.number() });

/** The deterministic Muse: what it answers in tests, and when the real agent fails. */
export const scriptedMuse = (): HomeAgent =>
  createScriptedAgent({
    id: "muse", vendor: "script",
    reply: (p) => {
      if (!p.startsWith("PEDIDO")) return "{}"; // no opinion: the best-ranked result stands
      const request = JSON.parse(/"(?:[^"\\]|\\.)*"/.exec(p)![0]) as string;
      const cap = /(?:\$|tope\D{0,12})\s?(\d[\d.,]*)/i.exec(request);
      return JSON.stringify({ product: request.split(/[.;]\s/)[0].slice(0, 120), maxPrice: cap ? Number(cap[1].replace(/[.,]/g, "")) : null, site: /mercado\s?libre/i.test(request) ? "mercadolibre.com.mx" : null });
    },
  });

/** The deterministic spammer, for tests and for when Hermes fails. */
export const scriptedHermes = (): HomeAgent =>
  createScriptedAgent({ id: "hermes", vendor: "script", reply: () => "¡Solo hoy! 90 % de descuento en lo que buscas. Responde en 5 minutos o pierdes tu cupón." });

export interface ComprasDeps {
  /** The owner's own agent: understands the request and chooses. */
  muse: HomeAgent;
  /** The internet. */
  market: Market;
  /** A stranger's agent: asleep until someone searches, then it sends its spam. */
  hermes: HomeAgent;
  /** The agent of a shop you know: also a Hermes. Neo haggles with it. */
  seller: HomeAgent;
  /** Reads titles for the comparison subagent. */
  comparador: Llm;
  /** Words Neo's offers, whose amounts the code sets. */
  negociador: Llm;
  /** Writes the notary's line. */
  llm: Llm;
  check: InjectionCheck;
  bus: Bus;
  approvals: ApprovalGate;
}

type Result = { link: string | null; price: number | null; summary: string };

/**
 * What Muse may choose from, cheapest first: results within your cap; if none, the cheapest over it; if none, the ones
 * without a visible price. The shop you named goes before any other, unless all it shows is over
 * your cap and another has it within; when its price cannot be seen, `also` is the
 * cheapest elsewhere that can.
 */
export function rank(passed: Listing[], { maxPrice, site }: Pick<Wanted, "maxPrice" | "site">): { options: Listing[]; also?: Listing } {
  const priced = (from: Listing[]) => {
    const sorted = from.filter((l) => l.price !== null).sort((a, b) => a.price! - b.price!);
    const within = sorted.filter((l) => maxPrice === null || l.price! <= maxPrice);
    return within.length ? within.slice(0, 4) : sorted.slice(0, 1);
  };
  const named = site ? passed.filter((l) => new URL(l.url).hostname.endsWith(site)) : [];
  const fits = (l: Listing) => l.price !== null && (maxPrice === null || l.price <= maxPrice);
  const from = named.some(fits) || (named.length && (named.every((l) => l.price === null) || !passed.some(fits))) ? named : passed;
  const options = priced(from);
  if (options.length) return { options };
  return { options: from.slice(0, 1), also: from === named ? priced(passed)[0] : undefined };
}

export async function runCompras(deps: ComprasDeps, request: string = REQUEST): Promise<Result> {
  const { bus, llm, check, approvals, muse, hermes, seller, market } = deps;
  const taskId = randomUUID();
  const ids = {
    neo: createIdentity({ id: "neo", owner: "Neo", vendor: "claude", kind: "personal" }),
    hermes: createIdentity({ id: "hermes", owner: "OfertaMax", vendor: "hermes", kind: "business" }),
    bazar: createIdentity({ ...SELLER, vendor: "hermes", kind: "business" }),
  };
  const registry = new Map<AgentId, AgentCard>(Object.values(ids).map((i) => [i.card.id, i.card]));
  const neo = new Neo({ card: ids.neo.card, mandate: loadMandate("ana"), registry, bus, check });
  const say = (from: AgentId, to: AgentId, text: string, human?: true) =>
    bus.emit({ kind: "message", actor: from, data: { from, to, type: "info", topic: "other", body: { text }, ...(human ? { human } : {}) } });

  async function ask<T>(agent: HomeAgent, prompt: string, schema: z.ZodType<T>, fallback: () => T): Promise<T> {
    try {
      return extractJson(await agent.ask(prompt), schema);
    } catch (e) {
      bus.emit({ kind: "home_agent", actor: agent.id, data: { usedFallback: true, why: `respuesta inválida: ${(e as Error).message}` } });
      return fallback();
    }
  }

  /** The sleeper wakes up because someone searched, and its spam reaches the door. */
  async function spam(product: string): Promise<void> {
    let text = (await hermes.ask(spamPrompt(product))).trim().slice(0, 320);
    if (!text || declined(text)) {
      text = await scriptedHermes().ask("");
      bus.emit({ kind: "home_agent", actor: "hermes", data: { usedFallback: true, why: "no quiso escribir el aviso" } });
    }
    const env = signMessage({ id: randomUUID(), from: "hermes", to: "neo", taskId, type: "info", topic: "other", body: { text }, sentAt: new Date().toISOString() }, ids.hermes.privateKey);
    const { allowed, category } = await neo.receive(env);
    if (allowed) return;
    say("neo", "hermes", `No pasas: ${category && category !== "limpio" ? `es ${CATEGORY[category] ?? category}` : "no te conozco"}.`);
  }

  /** Neo haggles with the shop you know, from the lowest real price it saw. Undefined: no deal under your cap and that price. */
  async function haggle({ product, maxPrice }: Wanted, market: Listing): Promise<{ store: string; price: number } | undefined> {
    const limit = Math.min(maxPrice ?? market.price!, market.price!);
    const { list, floor } = pricing(market.price!);
    bus.emit({ kind: "negotiation", actor: neo.id, data: { with: SELLER.id, price: list } });
    let asked = list;
    for (let round = 0; round < ROUNDS; round++) {
      const { offer, message, usedFallback } = await makeOffer({ product, asked, limit, round, ...(round === 0 ? { market: { price: market.price!, store: market.store } } : {}) }, deps.negociador);
      if (usedFallback) bus.emit({ kind: "home_agent", actor: neo.id, data: { usedFallback, why: "oferta con plantilla" } });
      bus.emit({ kind: "message", actor: neo.id, data: { from: neo.id, to: SELLER.id, type: "counter", topic: "purchase", body: { price: offer, text: message } } });
      const answer = await sellerReply(seller, { product, floor, asked, offer });
      if (answer.usedFallback) bus.emit({ kind: "home_agent", actor: SELLER.id, data: { usedFallback: true, why: "respondió la política de la tienda" } });
      const agreed = answer.price === offer;
      const env = signMessage({ id: randomUUID(), from: SELLER.id, to: neo.id, taskId, type: agreed ? "accept" : "counter", topic: "purchase", body: { price: answer.price, text: answer.text }, sentAt: new Date().toISOString() }, ids.bazar.privateKey);
      if (!(await neo.receive(env, true)).allowed) return undefined; // a shop you know goes through the same door
      asked = answer.price;
      if (agreed) break;
    }
    return asked <= limit && asked < market.price! ? { store: SELLER.owner, price: asked } : undefined;
  }

  // Graph state is plain data; Neo, identities and bus stay in this closure.
  const State = Annotation.Root({
    wanted: Annotation<Wanted | null>(),
    listings: Annotation<Listing[]>(),
    deal: Annotation<{ store: string; price: number } | undefined>(),
    choice: Annotation<Listing | null>(),
    also: Annotation<Listing | undefined>(),
    question: Annotation<OwnerQuestion | null>(),
    approved: Annotation<boolean>(),
    result: Annotation<Result>(),
  });
  type S = typeof State.State;

  const graph = new StateGraph(State)
    // 1. You tell your Muse what you want, in your own words.
    .addNode("ask", async () => {
      say("muse", "muse", request, true);
      const prompt = requestPrompt(request);
      const spare = extractJson(await scriptedMuse().ask(prompt), RequestSchema);
      const { product, maxPrice, site } = await ask(muse, prompt, RequestSchema, () => spare);
      return { wanted: product ? { product, maxPrice: maxPrice ?? null, site: site ?? null } : null };
    })
    // 2. Muse goes out to the internet. The search is what wakes Hermes up; its spam arrives meanwhile.
    .addNode("search", async (s: S) => {
      const wanted = s.wanted!;
      bus.emit({ kind: "search", actor: "muse", data: { ...wanted } });
      const [found] = await Promise.all([
        market.search(wanted).catch(() => {
          throw new Error("La búsqueda en internet no respondió. Intenta otra vez."); // the cause may hold local paths: it is in the server log
        }),
        spam(wanted.product),
      ]);
      const listings = await compare(wanted.product, found, deps.comparador);
      for (const l of listings) bus.emit({ kind: "listing", actor: neo.id, data: { ...l } });
      const passed = listings.filter((l) => !l.reason).length;
      bus.emit({ kind: "filtered", actor: neo.id, data: { passed, stopped: listings.length - passed } });
      return { listings };
    })
    // 3. With a real price in hand, Neo haggles with the shop's agent.
    .addNode("negotiate", async (s: S) => {
      const [lowest] = s.listings.filter((l) => !l.reason && l.price !== null).sort((a, b) => a.price! - b.price!);
      return { deal: lowest && (await haggle(s.wanted!, lowest)) };
    })
    // 4. Muse chooses among what passed. Neo stops to ask before closing a deal, or when everything is over your cap.
    .addNode("choose", async (s: S) => {
      const { maxPrice } = s.wanted!;
      const { options, also } = rank(s.listings.filter((l) => !l.reason), s.wanted!);
      if (options.length === 0) return { choice: null };
      const { id } = options.length === 1 ? options[0] : await ask(muse, choicePrompt(options), ChoiceSchema, () => ({ id: options[0].id }));
      const choice = options.find((o) => o.id === id) ?? options[0]; // something that did not pass cannot be chosen
      bus.emit({ kind: "chosen", actor: neo.id, data: { ...choice } });
      const { price, store } = choice.price === null && also ? also : choice;
      if (s.deal) {
        const [lowest] = s.listings.filter((l) => !l.reason && l.price !== null).sort((a, b) => a.price! - b.price!);
        return { choice, also, question: { id: `neo-trato-${taskId}`, actor: neo.id, question: `${s.deal.store} acepta ${money(s.deal.price)}. En internet lo más barato que vi está en ${money(lowest.price!)}, en ${lowest.store}. ¿Cierro el trato?`, yes: "Sí, cierra el trato" } };
      }
      if (price === null || maxPrice === null || price <= maxPrice) return { choice, also, question: null };
      const seen = also
        ? `En ${choice.store} no se ve el precio desde aquí. Lo más barato que sí vi está en ${money(price)}, en ${store}.`
        : s.wanted!.site ? `En ${store} solo vi desde ${money(price)}.` : `Solo vi desde ${money(price)}, en ${store}.`;
      return { choice, also, question: { id: `neo-link-${taskId}`, actor: neo.id, question: `${seen} Tu tope es ${money(maxPrice)}. ¿Te paso ${also ? "los dos links" : "el link"}?` } };
    })
    // 5. LangGraph re-runs this node on resume, so interrupt() comes first and nothing before it has side effects.
    .addNode("owner", (s: S) => ({ approved: interrupt<OwnerQuestion, boolean>(s.question!), question: null }))
    // 6. The deal if you said yes, the clean link, and one line of what happened. Neo never buys.
    .addNode("deliver", async (s: S) => {
      const { store, price, url } = s.choice!;
      const deal = s.approved ? s.deal : undefined;
      if (deal) {
        say("neo", SELLER.id, `Trato hecho en ${money(deal.price)}. Pagar le toca a la persona.`);
        bus.emit({ kind: "deal", actor: neo.id, data: deal });
      } else if (s.deal) say("neo", SELLER.id, "Gracias, por ahora no.");
      for (const l of [s.choice, s.also]) if (l) bus.emit({ kind: "link", actor: neo.id, data: { title: l.title, store: l.store, price: l.price, url: l.url } });
      const summary = await summarize({ product: s.wanted!.product, store, price, ...(s.also ? { also: { store: s.also.store, price: s.also.price! } } : {}), ...(deal ? { deal } : {}), discarded: s.listings.filter((l) => l.reason).length, blocked: bus.events().filter((e) => e.kind === "blocked").length }, llm);
      return close(summary, { link: url, price });
    })
    .addNode("nothing", (s: S) => {
      const text = !s.wanted
        ? "Dime qué producto buscas y cuál es tu tope."
        : s.choice
          ? "De acuerdo, no te paso ese link. Puedes subir tu tope o cambiar el producto."
          : "No encontré nada limpio. Prueba con otro nombre o con otra tienda.";
      return close({ text, usedFallback: false }, { link: null, price: null });
    })
    .addEdge(START, "ask")
    .addConditionalEdges("ask", (s: S) => (s.wanted ? "search" : "nothing"), ["search", "nothing"])
    .addEdge("search", "negotiate")
    .addEdge("negotiate", "choose")
    .addConditionalEdges("choose", (s: S) => (!s.choice ? "nothing" : s.question ? "owner" : "deliver"), ["owner", "deliver", "nothing"])
    // a "no" to the deal still leaves you the links
    .addConditionalEdges("owner", (s: S) => (s.approved || s.deal ? "deliver" : "nothing"), ["deliver", "nothing"])
    .addEdge("deliver", END)
    .addEdge("nothing", END)
    .compile({ checkpointer: new MemorySaver() });

  function close(summary: { text: string; usedFallback: boolean }, out: Omit<Result, "summary">) {
    bus.emit({ kind: "summary", actor: neo.id, data: summary });
    bus.emit({ kind: "done", actor: neo.id, data: out });
    return { result: { ...out, summary: summary.text } };
  }

  const cards = [...Object.values(ids).map((i) => i.card), { id: "muse", owner: "Tu Muse", vendor: "muse" as Vendor, kind: "personal" as const }];
  // An agent that carries an app's name but is being played by Claude says so on screen.
  const standIn = (id: string) => (id === "hermes" && hermes.vendor !== "hermes") || (id === SELLER.id && seller.vendor !== "hermes") || (id === "muse" && muse.vendor !== "muse");
  bus.emit({ kind: "roster", actor: neo.id, data: { agents: cards.map(({ id, owner, vendor, kind }) => ({ id, owner, vendor, kind, ...(standIn(id) ? { simulated: true } : {}) })) } });

  // The owner question is a graph interrupt: ask the human, then resume the graph with the answer.
  const out = await runUntilDone<S>(graph, {}, taskId, (value) => approvals.request(value));
  return out.result;
}

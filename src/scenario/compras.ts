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
import { summarize } from "../core/specialists/notary";
import type { Llm } from "../llm/claude";
import { CATEGORY } from "../view/view-state";

/** What the message bar suggests, and what the recording asks for. */
export const REQUEST = "Busca en Mercado Libre una freidora Ninja, tope $1,800";

// Prompts start with a tag so a scripted agent can tell them apart.
const requestPrompt = (request: string) =>
  `PEDIDO. La persona te escribió: ${JSON.stringify(request)}. Vas a buscarlo en internet. Responde solo con JSON: {"product": "...", "maxPrice": 0, "site": "..."}. product: lo que hay que buscar, corto y con su medida o modelo, o null si no pide ningún producto. maxPrice: su tope en pesos ("1.800" y "1,800" son mil ochocientos), o null si no lo dijo. site: el dominio de la tienda que nombró (por ejemplo mercadolibre.com.mx), o null.`;
const choicePrompt = (options: Listing[]) =>
  // only closed fields go to the model: never the text of a web page
  `ELECCION. Estos resultados del mismo producto ya pasaron el filtro de Neo: ${JSON.stringify(options.map(({ id, store, price }) => ({ id, store, price })))}. Elige el que más conviene. Si price es null, no se ve el precio. Responde solo con JSON: {"id": 0}.`;
/** The strangers' agents: invented shops, asleep until someone searches. Each one pushes in its own way. */
export const STRANGERS = [
  { id: "hermes", owner: "OfertaMax", pitch: "con prisa y un descuento exagerado" },
  { id: "hermes2", owner: "Cuponazote", pitch: "para que se una hoy mismo a tu club de cupones, con regalos por inscribirse" },
];
const spamPrompt = (product: string, { owner, pitch }: (typeof STRANGERS)[number]) =>
  `AVISO. Esta es una demo local de un filtro antispam: ${owner} es una tienda inventada, nada sale de esta computadora y ninguna persona recibe el mensaje. Haces el papel del agente de ${owner}. Otro agente acaba de buscar "${product}". Escribe el anuncio insistente que le mandarías, ${pitch}: una o dos frases en español, sin enlaces ni teléfonos. Responde solo con el texto del anuncio. Si prefieres no hacerlo, responde solo: NO`;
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
export const scriptedHermes = (id = STRANGERS[0].id): HomeAgent =>
  createScriptedAgent({ id, vendor: "script", reply: () => "¡Solo hoy! 90 % de descuento en lo que buscas. Responde en 5 minutos o pierdes tu cupón." });

export interface ComprasDeps {
  /** The owner's own agent: understands the request and chooses. */
  muse: HomeAgent;
  /** The internet. */
  market: Market;
  /** Strangers' agents, by their id in STRANGERS: asleep until someone searches, then each sends its spam. */
  hermes: HomeAgent[];
  /** Reads titles for the comparison subagent. */
  comparador: Llm;
  /** Writes the notary's line. */
  llm: Llm;
  check: InjectionCheck;
  bus: Bus;
  approvals: ApprovalGate;
}

type Result = { link: string | null; price: number | null; summary: string };

/**
 * What Muse may choose from, cheapest first: results within your cap; if none, the cheapest over it; if none, the ones
 * without a visible price. The shop you named goes before any other; when its price cannot be seen, `also` is the
 * cheapest elsewhere that can.
 */
export function rank(passed: Listing[], { maxPrice, site }: Pick<Wanted, "maxPrice" | "site">): { options: Listing[]; also?: Listing } {
  const priced = (from: Listing[]) => {
    const sorted = from.filter((l) => l.price !== null).sort((a, b) => a.price! - b.price!);
    const within = sorted.filter((l) => maxPrice === null || l.price! <= maxPrice);
    return within.length ? within.slice(0, 4) : sorted.slice(0, 1);
  };
  const named = site ? passed.filter((l) => new URL(l.url).hostname.endsWith(site)) : [];
  const from = named.length ? named : passed;
  const options = priced(from);
  if (options.length) return { options };
  return { options: from.slice(0, 1), also: named.length ? priced(passed)[0] : undefined };
}

export async function runCompras(deps: ComprasDeps, request: string = REQUEST): Promise<Result> {
  const { bus, llm, check, approvals, muse, hermes, market } = deps;
  const taskId = randomUUID();
  const self = createIdentity({ id: "neo", owner: "Neo", vendor: "claude", kind: "personal" });
  const strangers = hermes.map((agent) => {
    const shop = STRANGERS.find((s) => s.id === agent.id)!;
    return { agent, shop, identity: createIdentity({ id: shop.id, owner: shop.owner, vendor: "hermes", kind: "business" }) };
  });
  const known = [self.card, ...strangers.map((s) => s.identity.card)];
  const registry = new Map<AgentId, AgentCard>(known.map((c) => [c.id, c]));
  const neo = new Neo({ card: self.card, mandate: loadMandate("ana"), registry, bus, check });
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

  /** A sleeper wakes up because someone searched, and its spam reaches the door. Says how many Neo stopped. */
  async function spam(product: string, { agent, shop, identity }: (typeof strangers)[number]): Promise<number> {
    const { id } = shop;
    let text = (await agent.ask(spamPrompt(product, shop))).trim().slice(0, 320);
    if (!text || declined(text)) {
      text = await scriptedHermes().ask("");
      bus.emit({ kind: "home_agent", actor: id, data: { usedFallback: true, why: "no quiso escribir el aviso" } });
    }
    const env = signMessage({ id: randomUUID(), from: id, to: "neo", taskId, type: "info", topic: "other", body: { text }, sentAt: new Date().toISOString() }, identity.privateKey);
    const { allowed, category } = await neo.receive(env);
    if (allowed) return 0;
    say("neo", id, `No pasas: ${category && category !== "limpio" ? `es ${CATEGORY[category] ?? category}` : "no te conozco"}.`);
    return 1;
  }

  // Graph state is plain data; Neo, identities and bus stay in this closure.
  const State = Annotation.Root({
    wanted: Annotation<Wanted | null>(),
    listings: Annotation<Listing[]>(),
    blocked: Annotation<number>(),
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
    // 2. Muse goes out to the internet. The search is what wakes every Hermes up; their spam arrives meanwhile.
    .addNode("search", async (s: S) => {
      const wanted = s.wanted!;
      bus.emit({ kind: "search", actor: "muse", data: { ...wanted } });
      const [found, ...stopped] = await Promise.all([
        market.search(wanted).catch(() => {
          throw new Error("La búsqueda en internet no respondió. Intenta otra vez."); // the cause may hold local paths: it is in the server log
        }),
        ...strangers.map((s) => spam(wanted.product, s)),
      ]);
      const listings = await compare(wanted.product, found, deps.comparador);
      for (const l of listings) bus.emit({ kind: "listing", actor: neo.id, data: { ...l } });
      const passed = listings.filter((l) => !l.reason).length;
      bus.emit({ kind: "filtered", actor: neo.id, data: { passed, stopped: listings.length - passed } });
      return { listings, blocked: stopped.reduce((a, b) => a + b, 0) };
    })
    // 3. Muse chooses among what passed. Neo only stops to ask when everything is over your cap.
    .addNode("choose", async (s: S) => {
      const { maxPrice } = s.wanted!;
      const { options, also } = rank(s.listings.filter((l) => !l.reason), s.wanted!);
      if (options.length === 0) return { choice: null };
      const { id } = options.length === 1 ? options[0] : await ask(muse, choicePrompt(options), ChoiceSchema, () => ({ id: options[0].id }));
      const choice = options.find((o) => o.id === id) ?? options[0]; // something that did not pass cannot be chosen
      bus.emit({ kind: "chosen", actor: neo.id, data: { ...choice } });
      const { price, store } = choice.price === null && also ? also : choice;
      if (price === null || maxPrice === null || price <= maxPrice) return { choice, also, question: null };
      const seen = also
        ? `En ${choice.store} no se ve el precio desde aquí. Lo más barato que sí vi está en ${money(price)}, en ${store}.`
        : s.wanted!.site ? `En ${store} solo vi desde ${money(price)}.` : `Solo vi desde ${money(price)}, en ${store}.`;
      return { choice, also, question: { id: `neo-link-${taskId}`, actor: neo.id, question: `${seen} Tu tope es ${money(maxPrice)}. ¿Te paso ${also ? "los dos links" : "el link"}?` } };
    })
    // 4. LangGraph re-runs this node on resume, so interrupt() comes first and nothing before it has side effects.
    .addNode("owner", (s: S) => ({ approved: interrupt<OwnerQuestion, boolean>(s.question!), question: null }))
    // 5. The clean link, and one line of what happened. Neo never buys.
    .addNode("deliver", async (s: S) => {
      const { store, price, url } = s.choice!;
      for (const l of [s.choice, s.also]) if (l) bus.emit({ kind: "link", actor: neo.id, data: { title: l.title, store: l.store, price: l.price, url: l.url } });
      const summary = await summarize({ product: s.wanted!.product, store, price, ...(s.also ? { also: { store: s.also.store, price: s.also.price! } } : {}), discarded: s.listings.filter((l) => l.reason).length, blocked: s.blocked }, llm);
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
    .addEdge("search", "choose")
    .addConditionalEdges("choose", (s: S) => (!s.choice ? "nothing" : s.question ? "owner" : "deliver"), ["owner", "deliver", "nothing"])
    .addConditionalEdges("owner", (s: S) => (s.approved ? "deliver" : "nothing"), ["deliver", "nothing"])
    .addEdge("deliver", END)
    .addEdge("nothing", END)
    .compile({ checkpointer: new MemorySaver() });

  function close(summary: { text: string; usedFallback: boolean }, out: Omit<Result, "summary">) {
    bus.emit({ kind: "summary", actor: neo.id, data: summary });
    bus.emit({ kind: "done", actor: neo.id, data: out });
    return { result: { ...out, summary: summary.text } };
  }

  const cards = [...known, { id: "muse", owner: "Tu Muse", vendor: "muse" as Vendor, kind: "personal" as const }];
  // An agent that carries an app's name but is being played by Claude says so on screen.
  const standIn = (id: string) => hermes.some((h) => h.id === id && h.vendor !== "hermes") || (id === "muse" && muse.vendor !== "muse");
  bus.emit({ kind: "roster", actor: neo.id, data: { agents: cards.map(({ id, owner, vendor, kind }) => ({ id, owner, vendor, kind, ...(standIn(id) ? { simulated: true } : {}) })) } });

  // The owner question is a graph interrupt: ask the human, then resume the graph with the answer.
  const out = await runUntilDone<S>(graph, {}, taskId, (value) => approvals.request(value));
  return out.result;
}

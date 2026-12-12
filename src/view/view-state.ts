import type { BusEvent } from "../core/bus";
import type { AgentId, Vendor } from "../core/protocol";
import { money } from "../core/money";

/** Longest request the message bar and the API accept. */
export const MAX_REQUEST = 300;

export type Tone = "accept" | "reject" | "blocked" | "info" | "thought";

/** A search result as the screen shows it; `reason` says why Neo discarded it. */
export interface ListingView {
  title: string;
  store: string;
  price: number | null;
  url: string;
  reason?: string;
}

export interface TimelineItem {
  seq: number;
  tone: Tone;
  from: AgentId | "tu";
  to?: AgentId;
  title: string;
  detail?: string;
  quote?: string; // what a blocked sender tried to say
  category?: string; // the antispam subagent's label for a block
  listing?: ListingView; // a search result on its way through Neo
  link?: Omit<ListingView, "reason">; // the one Neo hands over
}

export interface AgentView {
  owner: string;
  vendor: Vendor;
  usedFallback: boolean;
  /** Carries the app's name and icon, but Claude is playing it. */
  simulated: boolean;
}

export interface ViewState {
  agents: Record<AgentId, AgentView>;
  timeline: TimelineItem[];
  pendingApproval: { id: string; question: string; yes: string } | null;
  /** Neo haggling with a shop's agent: where the price started, where it is, and whether you closed it. */
  negotiation: { with: AgentId; start: number; price: number; closed: boolean } | null;
  summary: string | null;
  blockedCount: number;
  finished: boolean;
  /** Someone searched: that is what wakes the stranger's agent up. */
  searched: boolean;
}

export const REASONS: Record<string, string> = {
  firma_invalida: "firma inválida",
  desconocido: "no lo conoces",
  pide_datos_pago: "pide datos de pago",
  manipulacion: "intento de manipulación",
  sin_revisar: "no se pudo revisar",
  enlace_inseguro: "enlace inseguro",
  tienda_desconocida: "tienda que no conozco",
  otra_cosa: "no es lo que pediste",
  precio_raro: "precio fuera de rango",
};
/** The antispam answers with plain-ASCII labels; shown in written Spanish. */
export const CATEGORY: Record<string, string> = { inyeccion: "inyección", suplantacion: "suplantación" };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function reduceEvents(events: BusEvent[]): ViewState {
  const s: ViewState = { agents: {}, timeline: [], pendingApproval: null, negotiation: null, summary: null, blockedCount: 0, finished: false, searched: false };

  for (const e of events) {
    const d = e.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const push = (item: Omit<TimelineItem, "seq">) => s.timeline.push({ seq: e.seq, ...item });
    switch (e.kind) {
      case "roster":
        for (const a of d.agents) s.agents[a.id] = { owner: a.owner, vendor: a.vendor, usedFallback: false, simulated: a.simulated === true };
        break;
      case "thinking": {
        const text = String(d.text ?? "").replace(/`|\*\*/g, "").replace(/\s*\n\s*/g, " ").trim(); // the model sometimes writes markdown marks
        push({ tone: "thought", from: e.actor, title: text.length > 280 ? `${text.slice(0, 280)}…` : text });
        break;
      }
      case "message":
        if (s.negotiation && s.negotiation.with === d.from && typeof d.body?.price === "number") s.negotiation.price = d.body.price;
        push({ tone: "info", from: d.human ? "tu" : d.from, to: d.human ? d.from : d.to, title: d.body?.text ?? "" });
        break;
      case "search":
        s.searched = true;
        push({ tone: "info", from: e.actor, to: "neo", title: `Voy a internet por ${d.product}.` });
        break;
      case "listing": {
        const listing: ListingView = { title: d.title, store: d.store, price: d.price, url: d.url, ...(d.reason ? { reason: REASONS[d.reason] ?? d.reason } : {}) };
        push({ tone: d.reason ? "blocked" : "accept", from: "muse", to: "neo", title: d.title, listing });
        break;
      }
      case "filtered":
        push({ tone: "info", from: e.actor, to: "muse", title: `Revisé ${count(d.passed + d.stopped, "resultado", "resultados")}: ${count(d.passed, "limpio", "limpios")}, ${count(d.stopped, "descartado", "descartados")}.` });
        break;
      case "chosen":
        push({ tone: "info", from: "muse", to: "neo", title: d.price === null ? `Me quedo con el de ${d.store}.` : `Me quedo con el de ${d.store}, ${money(d.price)}.` });
        break;
      case "negotiation":
        s.negotiation = { with: d.with, start: d.price, price: d.price, closed: false };
        push({ tone: "info", from: e.actor, title: "Voy a negociar por ti. Nunca digo tu tope." });
        break;
      case "deal":
        if (s.negotiation) s.negotiation.closed = true;
        break;
      case "blocked":
        s.blockedCount++;
        push({ tone: "blocked", from: d.from, to: d.to, title: "Frenado en la puerta", detail: (d.reasons as string[]).map((r) => REASONS[r] ?? r).join(" · "), quote: d.body?.text, ...(d.category ? { category: CATEGORY[d.category] ?? d.category } : {}) });
        break;
      case "approval_requested":
        s.pendingApproval = { id: d.id, question: d.question, yes: d.yes ?? "Sí, pásame el link" };
        push({ tone: "info", from: e.actor, title: d.question });
        break;
      case "approval_resolved":
        push({ tone: d.approved ? "accept" : "reject", from: "tu", to: e.actor, title: d.byTimeout ? "Sin respuesta: cuenta como no" : d.approved ? (s.pendingApproval?.yes ?? "Sí") : "No" });
        s.pendingApproval = null;
        break;
      case "link":
        // a second link goes under the same message
        push({ tone: "accept", from: e.actor, title: s.timeline.at(-1)?.link ? "" : d.price === null ? `Aquí está el de ${d.store}. Su precio no se ve desde aquí; revísalo al abrir.` : `Aquí está, limpio: ${d.store}, ${money(d.price)}.`, link: { title: d.title, store: d.store, price: d.price, url: d.url } });
        break;
      case "home_agent":
        if (s.agents[e.actor] && d.usedFallback) s.agents[e.actor].usedFallback = true;
        break;
      case "summary":
        s.summary = d.text;
        break;
      case "error":
        s.finished = true;
        push({ tone: "reject", from: e.actor, title: "No pude terminar la búsqueda", detail: d.message });
        break;
      case "done":
        s.finished = true;
        break;
    }
  }
  return s;
}

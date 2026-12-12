import type { BusEvent } from "../core/bus";
import type { AgentId, Vendor } from "../core/protocol";
import { money } from "../core/money";

export type Tone = "propose" | "counter" | "accept" | "reject" | "blocked" | "info" | "thought";
/** Names an icon; the screen maps each to a line icon (no emojis). */
export type IconName = "request" | "search" | "purchase" | "payment" | "message" | "thought" | "decision" | "blocked" | "ask" | "verified" | "failed" | "error" | "portero" | "negotiate";

export interface TimelineItem {
  seq: number;
  actor: AgentId; // who handled it
  tone: Tone;
  icon: IconName;
  from: AgentId;
  to?: AgentId;
  title: string;
  detail?: string;
  specialist?: string;
  decision?: { pApprove: number; threshold: number | null; verdict: "act" | "ask" };
  isMessage?: boolean; // only allowed messages take a route and a decision
  quote?: string; // what a blocked sender tried to say
  category?: string; // the antispam subagent's label for a block
  subagent?: "negociador"; // a thought from one of Neo's subagents
  offer?: { product: string; price: number; deliveryDays?: number }; // what a shop answered to the search, let in or blocked
}

export interface AgentView {
  owner: string;
  vendor: Vendor;
  kind: "personal" | "business";
  status: "idle" | "thinking" | "done";
  usedFallback: boolean;
  /** A scripted stand-in for an agent of that vendor, not the real thing. */
  simulated: boolean;
}

export interface ViewState {
  agents: Record<AgentId, AgentView>;
  timeline: TimelineItem[];
  pendingApproval: { id: string; question: string; amount?: number } | null;
  summary: string | null;
  blockedCount: number;
  finished: boolean;
  negotiation: { asked?: number; limit?: number; offers: number[]; agreed?: number; verified: boolean };
}

export const REASONS: Record<string, string> = {
  firma_invalida: "firma inválida",
  desconocido: "no lo conoces",
  pide_datos_pago: "pide datos de pago",
  manipulacion: "intento de manipulación",
  sin_revisar: "no se pudo revisar el texto",
};
// The antispam answers with plain-ASCII labels; shown in written Spanish.
export const CATEGORY: Record<string, string> = { inyeccion: "inyección", suplantacion: "suplantación" };
const TOPIC_ICON: Record<string, IconName> = { purchase: "purchase", payment: "payment", other: "message" };
const TONE: Record<string, Tone> = { propose: "propose", counter: "counter", accept: "accept", reject: "reject" };

interface Body {
  product?: string;
  price?: number;
  deliveryDays?: number;
  text?: string;
}

/** What an agent said, in its own words when it has them. */
function messageTitle(type: string, b: Body, human: boolean): { title: string; detail?: string } {
  if (human) return { title: "Le pides algo", detail: b.text };
  const price = b.price === undefined ? "" : ` ${money(b.price)}`;
  const plain = { request: `¿Tienes ${b.product}?`, counter: `Ofrece${price}`, accept: `Acepta${price}`, reject: `Rechaza${price}` }[type];
  return { title: b.text ?? plain ?? type };
}

/** The answer to a search: a shop naming a product and its price. */
const offerOf = (b: Body = {}): Pick<TimelineItem, "offer"> =>
  b.product !== undefined && b.price !== undefined ? { offer: { product: b.product, price: b.price, deliveryDays: b.deliveryDays } } : {};

export function reduceEvents(events: BusEvent[]): ViewState {
  const s: ViewState = { agents: {}, timeline: [], pendingApproval: null, summary: null, blockedCount: 0, finished: false, negotiation: { offers: [], verified: false } };
  const push = (item: Omit<TimelineItem, "seq">, e: BusEvent) => s.timeline.push({ seq: e.seq, ...item });
  const lastMessage = (actor: AgentId, free: "specialist" | "decision") => s.timeline.findLast((i) => i.actor === actor && i.isMessage && !i[free]);

  for (const e of events) {
    const d = e.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    switch (e.kind) {
      case "roster":
        for (const a of d.agents) {
          s.agents[a.id] = { owner: a.owner, vendor: a.vendor, kind: a.kind, status: "idle", usedFallback: false, simulated: a.simulated === true };
          if (a.limit !== undefined) s.negotiation.limit = a.limit;
        }
        break;
      case "thinking": {
        const text = String(d.text ?? "").replace(/`|\*\*/g, "").replace(/\s*\n\s*/g, " ").trim(); // the model sometimes writes markdown marks
        push({ actor: e.actor, tone: "thought", icon: "thought", from: e.actor, title: "Piensa", detail: text.length > 280 ? `${text.slice(0, 280)}…` : text, ...(d.subagent ? { subagent: d.subagent } : {}) }, e);
        break;
      }
      case "message": {
        const { title, detail } = messageTitle(d.type, d.body ?? {}, Boolean(d.human));
        const price = d.body?.price;
        if (d.topic === "purchase" && typeof price === "number") {
          const n = s.negotiation;
          if (d.type === "counter" && s.agents[d.from]?.kind === "personal") n.offers.push(price);
          else if (d.type === "accept") n.agreed = price;
        }
        const icon: IconName = d.human ? "request" : (TOPIC_ICON[d.topic] ?? "message");
        push({ actor: e.actor, tone: TONE[d.type] ?? "info", icon, from: d.human ? "tu" : d.from, to: d.human ? d.from : d.to, title, detail, isMessage: !d.human, ...offerOf(d.body) }, e);
        break;
      }
      case "search":
        push({ actor: e.actor, tone: "info", icon: "search", from: e.actor, to: "neo", title: `Voy a internet por ${d.product}.` }, e);
        break;
      case "filtered":
        push({ actor: e.actor, tone: "info", icon: "verified", from: e.actor, to: "muse", title: `${d.passed === 1 ? "Pasó 1 oferta" : `Pasaron ${d.passed} ofertas`}. Frené ${d.stopped} ${d.stopped === 1 ? "estafa" : "estafas"}.` }, e);
        break;
      case "chosen":
        s.negotiation.asked = d.price;
        push({ actor: e.actor, tone: "info", icon: "purchase", from: "muse", to: "neo", title: `Quiero el de ${d.name}, ${money(d.price)}.`, isMessage: true }, e);
        break;
      case "route": {
        const item = lastMessage(e.actor, "specialist");
        if (item) item.specialist = d.specialist;
        break;
      }
      case "decision": {
        const decision = { pApprove: d.pApprove, threshold: d.threshold, verdict: d.verdict };
        const item = lastMessage(e.actor, "decision");
        const last = s.timeline.at(-1);
        // attach only while that message is still the latest thing this actor did
        if (item && (last === item || last?.actor !== e.actor || last.tone === "blocked")) item.decision = decision;
        else {
          const amount = d.action.amount !== undefined ? ` a ${money(d.action.amount)}` : "";
          push({ actor: e.actor, tone: "info", icon: "decision", from: e.actor, title: `Decide si ${d.action.kind === "reserve" ? "apartarlo" : d.action.kind}${amount}`, decision }, e);
        }
        break;
      }
      case "blocked":
        s.blockedCount++;
        push({ actor: e.actor, tone: "blocked", icon: "blocked", from: d.from, to: d.to, title: "Frenado en la puerta", detail: (d.reasons as string[]).map((r) => REASONS[r] ?? r).join(" · "), quote: d.body?.text, ...offerOf(d.body), ...(d.category ? { category: d.category } : {}) }, e);
        break;
      case "approval_requested":
        s.pendingApproval = { id: d.id, question: d.question, amount: d.amount };
        push({ actor: e.actor, tone: "info", icon: "ask", from: e.actor, title: "Te pregunta", detail: d.question }, e);
        break;
      case "approval_resolved":
        s.pendingApproval = null;
        push({ actor: e.actor, tone: d.approved ? "accept" : "reject", icon: "ask", from: "tu", to: e.actor, title: d.byTimeout ? "Sin respuesta: cuenta como no" : d.approved ? "Dijiste que sí" : "Dijiste que no" }, e);
        break;
      case "home_agent":
        if (s.agents[e.actor] && d.usedFallback) s.agents[e.actor].usedFallback = true;
        break;
      case "verified":
        if (d.ok) s.negotiation.verified = true;
        push({ actor: e.actor, tone: d.ok ? "accept" : "reject", icon: d.ok ? "verified" : "failed", from: e.actor, title: d.ok ? "Pedido verificado" : "No se pudo verificar", detail: d.detail }, e);
        break;
      case "summary":
        s.summary = d.text;
        break;
      case "error":
        s.finished = true;
        push({ actor: e.actor, tone: "reject", icon: "error", from: e.actor, title: "La corrida se detuvo", detail: d.message }, e);
        break;
      case "done":
        s.finished = true;
        break;
    }
    if (s.finished) for (const a of Object.values(s.agents)) a.status = "done";
    else {
      for (const a of Object.values(s.agents)) if (a.status === "thinking") a.status = "idle";
      const last = s.timeline.at(-1);
      if (last && s.agents[last.actor]) s.agents[last.actor].status = "thinking";
    }
  }
  return s;
}

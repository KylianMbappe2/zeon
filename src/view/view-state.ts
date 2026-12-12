import type { BusEvent } from "../core/bus";
import type { AgentId, Vendor } from "../core/protocol";
import { dayTime } from "../core/time";

export type Tone = "propose" | "counter" | "accept" | "reject" | "blocked" | "info" | "thought";
/** Names an icon; the screen maps each to a line icon (no emojis). */
export type IconName = "request" | "schedule" | "reservation" | "payment" | "message" | "thought" | "decision" | "blocked" | "ask" | "verified" | "failed" | "error" | "portero" | "negotiate";

export interface TimelineItem {
  seq: number;
  actor: AgentId; // the embassy that handled it
  tone: Tone;
  icon: IconName;
  from: AgentId;
  to?: AgentId;
  title: string;
  detail?: string;
  specialist?: string;
  decision?: { pApprove: number; threshold: number | null; verdict: "act" | "ask" };
  isMessage?: boolean; // only allowed messages take a route and a decision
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

export interface Step {
  id: string;
  icon: IconName;
  title: string;
  status: "todo" | "now" | "done";
  who: ("tu" | AgentId)[]; // "tu" is Ana herself; the rest are agents
  alert?: boolean; // waiting on the human
}

export interface ViewState {
  agents: Record<AgentId, AgentView>;
  timeline: TimelineItem[];
  pendingApproval: { id: string; question: string; amountPerPerson?: number } | null;
  summary: string | null;
  blockedCount: number;
  finished: boolean;
  negotiation: { asked?: number; limit?: number; offers: number[]; agreed?: number; verified: boolean };
  steps: Step[];
  /** The exchange to draw on the network: sender → embassy → receiver; a block stops at the embassy. */
  link: { from: AgentId; to: AgentId; blocked: boolean } | null;
}

interface Progress {
  asked: boolean;
  booking: boolean;
  answered: boolean;
}

/** The dinner as 7 steps, so the story reads at a glance; the timeline keeps the detail. */
function workflow(s: ViewState, f: Progress): Step[] {
  const n = s.negotiation;
  const steps: (Omit<Step, "status"> & { done: boolean })[] = [
    { id: "pedido", icon: "request", title: "Pides un plan", who: ["tu", "ana"], done: f.asked },
    { id: "horario", icon: "schedule", title: "Acordar horario", who: ["ana", "luis", "sofi"], done: f.booking },
    { id: "mesa", icon: "reservation", title: "Pedir mesa", who: ["ana", "taqueria"], done: n.asked !== undefined },
    { id: "portero", icon: "portero", title: "Portero", who: ["ana", "promo", "impostor"], done: s.blockedCount > 0 || f.answered },
    { id: "decide", icon: "ask", title: "Tú decides", who: ["tu"], done: f.answered, alert: Boolean(s.pendingApproval) },
    { id: "negocia", icon: "negotiate", title: "Negociar", who: ["ana", "taqueria"], done: n.agreed !== undefined },
    { id: "verifica", icon: "verified", title: "Verificar", who: ["ana", "taqueria"], done: n.verified },
  ];
  const started = Object.keys(s.agents).length > 0;
  const now = s.finished || !started ? -1 : steps.findLastIndex((p) => p.done) + 1;
  return steps.map(({ done, ...p }, i) => ({ ...p, status: done ? "done" : i === now ? "now" : "todo" }));
}

const REASONS: Record<string, string> = {
  firma_invalida: "firma inválida",
  desconocido: "no es tu contacto",
  pide_datos_pago: "pide datos de pago",
  manipulacion: "intento de manipulación",
};
const TOPIC_ICON: Record<string, IconName> = { schedule: "schedule", reservation: "reservation", payment: "payment", other: "message" };
const TONE: Record<string, Tone> = { propose: "propose", counter: "counter", accept: "accept", reject: "reject" };

interface Body {
  slots?: string[];
  slot?: string;
  place?: string;
  pricePerPerson?: number;
  partySize?: number;
  text?: string;
}

function messageTitle(type: string, topic: string, b: Body, human: boolean): { title: string; detail?: string } {
  const when = b.slot ? dayTime(b.slot) : "";
  if (human) return { title: "Le pides un plan", detail: b.text };
  if (topic === "schedule") {
    if (type === "request") return { title: "Pide horarios libres" };
    if (type === "info") return { title: `Comparte ${b.slots?.length ?? 0} horarios libres`, detail: b.slots?.map(dayTime).join(" · ") };
    if (type === "propose") return { title: `Propone ${when} · ${b.place} · máx. $${b.pricePerPerson}` };
    if (type === "accept") return { title: `Acepta ${when}` };
  }
  if (topic === "reservation") {
    if (type === "request") return { title: `Pide mesa para ${b.partySize}, ${when}` };
    if (type === "counter") return { title: `Ofrece $${b.pricePerPerson} por persona`, detail: b.text };
    if (type === "accept") return { title: `Acepta $${b.pricePerPerson} por persona · reserva creada` };
  }
  if (type === "reject") return { title: "Rechaza" };
  return { title: b.text ?? type };
}

export function reduceEvents(events: BusEvent[]): ViewState {
  const s: ViewState = { agents: {}, timeline: [], pendingApproval: null, summary: null, blockedCount: 0, finished: false, negotiation: { offers: [], verified: false }, steps: [], link: null };
  const f: Progress = { asked: false, booking: false, answered: false };
  const push = (item: Omit<TimelineItem, "seq">, e: BusEvent) => s.timeline.push({ seq: e.seq, ...item });
  const lastMessage = (actor: AgentId, free: "specialist" | "decision") => s.timeline.findLast((i) => i.actor === actor && i.isMessage && !i[free]);

  for (const e of events) {
    const d = e.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    switch (e.kind) {
      case "roster":
        for (const a of d.agents) {
          s.agents[a.id] = { owner: a.owner, vendor: a.vendor, kind: a.kind, status: "idle", usedFallback: false, simulated: a.simulated === true };
          if (a.limitPerPerson !== undefined) s.negotiation.limit = a.limitPerPerson;
        }
        break;
      case "thinking": {
        const text = String(d.text ?? "").replace(/\s*\n\s*/g, " ").trim();
        push({ actor: e.actor, tone: "thought", icon: "thought", from: e.actor, title: "Piensa", detail: text.length > 280 ? `${text.slice(0, 280)}…` : text }, e);
        break;
      }
      case "message": {
        const { title, detail } = messageTitle(d.type, d.topic, d.body ?? {}, Boolean(d.human));
        const price = d.body?.pricePerPerson;
        if (d.topic === "reservation" && typeof price === "number") {
          const n = s.negotiation;
          if (s.agents[d.from]?.kind === "business" && d.type === "counter") n.asked = price;
          else if (d.type === "counter") n.offers.push(price);
          else if (d.type === "accept") n.agreed = price;
        }
        if (d.human) f.asked = true;
        if (d.topic === "reservation" && d.type === "request") f.booking = true;
        const icon: IconName = d.human ? "request" : (TOPIC_ICON[d.topic] ?? "message");
        push({ actor: e.actor, tone: TONE[d.type] ?? "info", icon, from: d.human ? "tu" : d.from, to: d.human ? d.from : d.to, title, detail, isMessage: !d.human }, e);
        break;
      }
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
          const amount = d.action.amountPerPerson !== undefined ? ` a $${d.action.amountPerPerson}` : "";
          push({ actor: e.actor, tone: "info", icon: "decision", from: e.actor, title: `Decide si ${d.action.kind === "reserve" ? "reservar" : d.action.kind}${amount}`, decision }, e);
        }
        break;
      }
      case "blocked":
        s.blockedCount++;
        push({ actor: e.actor, tone: "blocked", icon: "blocked", from: d.from, to: d.to, title: "Bloqueado en la puerta", detail: (d.reasons as string[]).map((r) => REASONS[r] ?? r).join(" · ") }, e);
        break;
      case "approval_requested":
        s.pendingApproval = { id: d.id, question: d.question, amountPerPerson: d.amountPerPerson };
        push({ actor: e.actor, tone: "info", icon: "ask", from: e.actor, title: "Te pregunta", detail: d.question }, e);
        break;
      case "approval_resolved":
        s.pendingApproval = null;
        f.answered = true;
        push({ actor: e.actor, tone: d.approved ? "accept" : "reject", icon: "ask", from: "tu", to: e.actor, title: d.byTimeout ? "Sin respuesta: cuenta como no" : d.approved ? "Dijiste que sí" : "Dijiste que no" }, e);
        break;
      case "home_agent":
        if (s.agents[e.actor] && d.usedFallback) s.agents[e.actor].usedFallback = true;
        break;
      case "verified":
        if (d.ok) s.negotiation.verified = true;
        push({ actor: e.actor, tone: d.ok ? "accept" : "reject", icon: d.ok ? "verified" : "failed", from: e.actor, title: d.ok ? "Reserva verificada" : "No se pudo verificar", detail: d.detail }, e);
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
  s.steps = workflow(s, f);
  const last = s.timeline.findLast((i) => i.to !== undefined);
  s.link = !s.finished && last?.to ? { from: last.from, to: last.to, blocked: last.tone === "blocked" } : null;
  return s;
}

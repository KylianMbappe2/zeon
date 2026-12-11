import type { BusEvent } from "../core/bus";
import type { AgentId, Vendor } from "../core/protocol";
import { dayTime } from "../core/time";

export type Tone = "propose" | "counter" | "accept" | "reject" | "blocked" | "info" | "thought";

export interface TimelineItem {
  seq: number;
  actor: AgentId; // the embassy that handled it
  tone: Tone;
  icon: string;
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
}

export interface Step {
  id: string;
  icon: string;
  title: string;
  status: "todo" | "now" | "done";
  result?: string;
  alert?: boolean; // needs the human, or the portero caught something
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
}

interface Progress {
  asked: boolean;
  plan?: string;
  booking: boolean;
  answer?: string;
}

/** The dinner as 7 steps, so the story reads at a glance; the timeline keeps the detail. */
function workflow(s: ViewState, f: Progress): Step[] {
  const n = s.negotiation;
  const b = s.blockedCount;
  const steps: (Omit<Step, "status"> & { done: boolean })[] = [
    { id: "pedido", icon: "🗣️", title: "Ana pide un plan", done: f.asked },
    { id: "horario", icon: "📅", title: "Acordar horario", done: f.booking, result: f.booking ? f.plan : undefined },
    { id: "mesa", icon: "🍽️", title: "Pedir mesa", done: n.asked !== undefined, result: n.asked !== undefined ? `Piden $${n.asked}` : undefined },
    { id: "portero", icon: "🛂", title: "Portero", done: b > 0 || f.answer !== undefined, result: b > 0 || f.answer ? `${b} ${b === 1 ? "bloqueado" : "bloqueados"}` : undefined, alert: b > 0 },
    { id: "decide", icon: "✋", title: "Ana decide", done: f.answer !== undefined, result: f.answer ?? (s.pendingApproval ? "Te pregunta" : undefined), alert: Boolean(s.pendingApproval) },
    { id: "negocia", icon: "🤝", title: "Negociar", done: n.agreed !== undefined, result: n.agreed !== undefined ? `Acuerdo $${n.agreed}` : n.offers.length ? `Ofrece $${n.offers.at(-1)}` : undefined },
    { id: "verifica", icon: "✅", title: "Verificar", done: n.verified, result: n.verified ? "Reserva verificada" : undefined },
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
const TOPIC_ICON: Record<string, string> = { schedule: "📅", reservation: "🍽️", payment: "💳", other: "💬" };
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
  if (human) return { title: "Le pide a su agente", detail: b.text };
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
  const s: ViewState = { agents: {}, timeline: [], pendingApproval: null, summary: null, blockedCount: 0, finished: false, negotiation: { offers: [], verified: false }, steps: [] };
  const f: Progress = { asked: false, booking: false };
  const push = (item: Omit<TimelineItem, "seq">, e: BusEvent) => s.timeline.push({ seq: e.seq, ...item });
  const lastMessage = (actor: AgentId, free: "specialist" | "decision") => s.timeline.findLast((i) => i.actor === actor && i.isMessage && !i[free]);

  for (const e of events) {
    const d = e.data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    switch (e.kind) {
      case "roster":
        for (const a of d.agents) {
          s.agents[a.id] = { owner: a.owner, vendor: a.vendor, kind: a.kind, status: "idle", usedFallback: false };
          if (a.limitPerPerson !== undefined) s.negotiation.limit = a.limitPerPerson;
        }
        break;
      case "thinking": {
        const text = String(d.text ?? "").replace(/\s*\n\s*/g, " ").trim();
        push({ actor: e.actor, tone: "thought", icon: "💭", from: e.actor, title: `El agente de ${s.agents[e.actor]?.owner ?? e.actor} piensa`, detail: text.length > 280 ? `${text.slice(0, 280)}…` : text }, e);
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
        if (d.topic === "schedule" && d.type === "propose" && d.body?.slot) f.plan = `${dayTime(d.body.slot)} · ${d.body.place}`;
        if (d.topic === "reservation" && d.type === "request") f.booking = true;
        const icon = d.human ? "🗣️" : (TOPIC_ICON[d.topic] ?? "💬");
        push({ actor: e.actor, tone: TONE[d.type] ?? "info", icon, from: d.from, to: d.human ? undefined : d.to, title, detail, isMessage: !d.human }, e);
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
          push({ actor: e.actor, tone: "info", icon: "🎯", from: e.actor, title: `Decide si ${d.action.kind === "reserve" ? "reservar" : d.action.kind}${amount}`, decision }, e);
        }
        break;
      }
      case "blocked":
        s.blockedCount++;
        push({ actor: e.actor, tone: "blocked", icon: "🛂", from: d.from, to: d.to, title: "Bloqueado en la puerta", detail: (d.reasons as string[]).map((r) => REASONS[r] ?? r).join(" · ") }, e);
        break;
      case "approval_requested":
        s.pendingApproval = { id: d.id, question: d.question, amountPerPerson: d.amountPerPerson };
        push({ actor: e.actor, tone: "info", icon: "✋", from: e.actor, title: "Pregunta a su dueña", detail: d.question }, e);
        break;
      case "approval_resolved":
        s.pendingApproval = null;
        f.answer = d.byTimeout ? "Sin respuesta" : d.approved ? "Dijo que sí" : "Dijo que no";
        push({ actor: e.actor, tone: d.approved ? "accept" : "reject", icon: "✋", from: e.actor, title: d.byTimeout ? "Sin respuesta: cuenta como no" : d.approved ? "Ana dijo que sí" : "Ana dijo que no" }, e);
        break;
      case "home_agent":
        if (s.agents[e.actor] && d.usedFallback) s.agents[e.actor].usedFallback = true;
        break;
      case "verified":
        if (d.ok) s.negotiation.verified = true;
        push({ actor: e.actor, tone: d.ok ? "accept" : "reject", icon: d.ok ? "✅" : "❌", from: e.actor, title: d.ok ? "Reserva verificada" : "No se pudo verificar", detail: d.detail }, e);
        break;
      case "summary":
        s.summary = d.text;
        break;
      case "error":
        s.finished = true;
        push({ actor: e.actor, tone: "reject", icon: "⚠️", from: e.actor, title: "La corrida se detuvo", detail: d.message }, e);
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
  return s;
}

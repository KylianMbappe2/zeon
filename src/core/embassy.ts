import { Annotation, END, interrupt, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { randomUUID, type KeyObject } from "node:crypto";
import type { Llm } from "../llm/claude";
import type { ApprovalGate } from "./approvals";
import type { Bus } from "./bus";
import { bucketOf, decide, type Decision, type PastDecision, type ProposedAction } from "./decision";
import { inspect, type GateVerdict, type InjectionCheck } from "./gatekeeper";
import { signMessage } from "./identity";
import { runUntilDone, standalone, type OwnerQuestion } from "./owner-loop";
import type { Mandate } from "./mandate";
import type { AgentCard, AgentId, EnvoyMessage, SignedEnvelope } from "./protocol";
import { route, type SpecialistId } from "./router";

export interface EmbassyDeps {
  card: AgentCard;
  privateKey: KeyObject;
  mandate: Mandate;
  registry: Map<AgentId, AgentCard>;
  bus: Bus;
  llm: Llm;
  check: InjectionCheck;
  approvals: ApprovalGate;
  history: PastDecision[];
}

const ReceiveState = Annotation.Root({
  env: Annotation<SignedEnvelope>(),
  verdict: Annotation<GateVerdict>(),
  specialist: Annotation<SpecialistId | undefined>(),
});
const DecideState = Annotation.Root({
  action: Annotation<ProposedAction>(),
  question: Annotation<string>(),
  decision: Annotation<Decision>(),
  approved: Annotation<boolean>(),
});

/** One per person or business: signs what goes out, inspects and routes what comes in, decides or asks. Both flows are LangGraph graphs. */
export class Embassy {
  private readonly activeCounterparts = new Set<AgentId>();
  private readonly receiveGraph;
  private readonly decideGraph;

  constructor(private readonly deps: EmbassyDeps) {
    const { bus, registry, mandate, check, llm } = deps;
    this.receiveGraph = new StateGraph(ReceiveState)
      .addNode("puerta", async (s) => ({ verdict: await inspect(s.env, { registry, mandate, activeCounterparts: this.activeCounterparts }, check) }))
      .addNode("bloquear", (s) => {
        const { from, to, type, topic, body } = s.env.message;
        bus.emit({ kind: "blocked", actor: this.id, data: { from, to, type, topic, body, reasons: s.verdict.reasons, detail: s.verdict.detail } });
        return {};
      })
      .addNode("admitir", (s) => {
        const { from, to, type, topic, body } = s.env.message;
        bus.emit({ kind: "message", actor: this.id, data: { from, to, type, topic, body } });
        return {};
      })
      .addNode("ruta", async (s) => {
        const r = await route(s.env.message, llm);
        bus.emit({ kind: "route", actor: this.id, data: r });
        return { specialist: r.specialist };
      })
      .addEdge(START, "puerta")
      .addConditionalEdges("puerta", (s) => (s.verdict.allowed ? "admitir" : "bloquear"), ["admitir", "bloquear"])
      .addEdge("bloquear", END)
      .addEdge("admitir", "ruta")
      .addEdge("ruta", END)
      .compile();

    this.decideGraph = new StateGraph(DecideState)
      .addNode("evaluar", (s) => ({ decision: this.assess(s.action) }))
      // The owner question is an interrupt: first statement, so a resume re-runs it with no side effects before.
      .addNode("dueña", (s) => ({
        approved: interrupt<OwnerQuestion, boolean>({ id: this.approvalId(s.action), actor: this.id, question: s.question, amountPerPerson: s.action.amountPerPerson }),
      }))
      .addNode("registrar", (s) => {
        const approved = s.decision.verdict === "act" || s.approved;
        this.record(s.action, approved);
        return { approved };
      })
      .addEdge(START, "evaluar")
      .addConditionalEdges("evaluar", (s) => (s.decision.verdict === "act" ? "registrar" : "dueña"), ["registrar", "dueña"])
      .addEdge("dueña", "registrar")
      .addEdge("registrar", END)
      .compile({ checkpointer: new MemorySaver() });
  }

  /** The compiled graphs, to draw them. */
  graphs() {
    return { recibir: this.receiveGraph, decidir: this.decideGraph };
  }

  get id(): AgentId {
    return this.deps.card.id;
  }

  send(to: AgentId, partial: Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">): SignedEnvelope {
    this.activeCounterparts.add(to);
    return signMessage({ id: randomUUID(), from: this.id, to, sentAt: new Date().toISOString(), ...partial }, this.deps.privateKey);
  }

  async receive(env: SignedEnvelope): Promise<GateVerdict & { specialist?: SpecialistId }> {
    const { verdict, specialist } = await standalone(() => this.receiveGraph.invoke({ env }));
    return verdict.allowed ? { ...verdict, specialist } : verdict;
  }

  /** Decides under the mandate and emits the `decision` event; does not ask or record. */
  assess(action: ProposedAction) {
    const d = decide(action, this.deps.mandate, this.deps.history);
    this.deps.bus.emit({ kind: "decision", actor: this.id, data: { action, ...d } });
    return d;
  }

  /** The id an approval for this action gets (stable until `record` runs). */
  approvalId(action: ProposedAction): string {
    return `${this.id}-${action.kind}-${this.deps.history.length + 1}`;
  }

  record(action: ProposedAction, approved: boolean): void {
    const { mandate, history } = this.deps;
    history.push({ kind: action.kind, bucket: bucketOf(action, mandate), approved });
  }

  async decideAndMaybeAsk(action: ProposedAction, question: string): Promise<boolean> {
    const out = await runUntilDone<{ approved: boolean }>(this.decideGraph, { action, question }, randomUUID(), (q) => this.deps.approvals.request(q));
    return out.approved;
  }
}

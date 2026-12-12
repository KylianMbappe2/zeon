import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { randomUUID, type KeyObject } from "node:crypto";
import type { Bus } from "./bus";
import { bucketOf, decide, type PastDecision, type ProposedAction } from "./decision";
import { inspect, type GateVerdict, type InjectionCheck } from "./gatekeeper";
import { signMessage } from "./identity";
import { standalone } from "./owner-loop";
import type { Mandate } from "./mandate";
import type { AgentCard, AgentId, EnvoyMessage, SignedEnvelope } from "./protocol";
import { route, type SpecialistId } from "./router";

export interface NeoDeps {
  card: AgentCard;
  privateKey: KeyObject;
  mandate: Mandate;
  registry: Map<AgentId, AgentCard>;
  bus: Bus;
  check: InjectionCheck;
  history: PastDecision[];
}

const ReceiveState = Annotation.Root({
  env: Annotation<SignedEnvelope>(),
  verdict: Annotation<GateVerdict>(),
  route: Annotation<ReturnType<typeof route> | undefined>(),
});

/** Stands between its owner's agent and everyone else's: signs what goes out, inspects and routes what comes in, and decides under the mandate. */
export class Neo {
  private readonly activeCounterparts = new Set<AgentId>();
  private readonly receiveGraph;

  constructor(private readonly deps: NeoDeps) {
    const { bus, registry, mandate, check } = deps;
    // The firewall: rules and the antispam subagent at the door, then the generalist blocks or admits and routes.
    this.receiveGraph = new StateGraph(ReceiveState)
      .addNode("puerta", async (s) => ({ verdict: await inspect(s.env, { registry, mandate, activeCounterparts: this.activeCounterparts }, check) }))
      .addNode("generalista", (s) => ({ route: s.verdict.allowed ? route(s.env.message, s.verdict.topic) : undefined }))
      .addNode("bloquear", (s) => {
        const { from, to, type, topic, body } = s.env.message;
        const { reasons, detail, category } = s.verdict;
        bus.emit({ kind: "blocked", actor: this.id, data: { from, to, type, topic, body, reasons, detail, category } });
        return {};
      })
      .addNode("admitir", (s) => {
        const { from, to, type, topic, body } = s.env.message;
        bus.emit({ kind: "message", actor: this.id, data: { from, to, type, topic, body } });
        bus.emit({ kind: "route", actor: this.id, data: s.route! });
        return {};
      })
      .addEdge(START, "puerta")
      .addEdge("puerta", "generalista")
      .addConditionalEdges("generalista", (s) => (s.route ? "admitir" : "bloquear"), ["admitir", "bloquear"])
      .addEdge("bloquear", END)
      .addEdge("admitir", END)
      .compile();
  }

  get id(): AgentId {
    return this.deps.card.id;
  }

  send(to: AgentId, partial: Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">): SignedEnvelope {
    this.activeCounterparts.add(to);
    return signMessage({ id: randomUUID(), from: this.id, to, sentAt: new Date().toISOString(), ...partial }, this.deps.privateKey);
  }

  async receive(env: SignedEnvelope): Promise<GateVerdict & { specialist?: SpecialistId }> {
    const { verdict, route: r } = await standalone(() => this.receiveGraph.invoke({ env }));
    return verdict.allowed ? { ...verdict, specialist: r?.specialist } : verdict;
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

}

import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { Bus } from "./bus";
import { inspect, type GateVerdict, type InjectionCheck } from "./gatekeeper";
import { standalone } from "./owner-loop";
import type { Mandate } from "./mandate";
import type { AgentCard, AgentId, SignedEnvelope } from "./protocol";
import { route, type SpecialistId } from "./router";

export interface NeoDeps {
  card: AgentCard;
  mandate: Mandate;
  registry: Map<AgentId, AgentCard>;
  bus: Bus;
  check: InjectionCheck;
}

const ReceiveState = Annotation.Root({
  env: Annotation<SignedEnvelope>(),
  solicited: Annotation<boolean>(),
  verdict: Annotation<GateVerdict>(),
  route: Annotation<ReturnType<typeof route> | undefined>(),
});

/** Stands between its owner's agent and everyone else's: inspects and routes what comes in. */
export class Neo {
  private readonly receiveGraph;

  constructor(private readonly deps: NeoDeps) {
    const { bus, registry, mandate, check } = deps;
    // The firewall: rules and the antispam subagent at the door, then the generalist blocks or admits and routes.
    this.receiveGraph = new StateGraph(ReceiveState)
      .addNode("puerta", async (s) => ({ verdict: await inspect(s.env, { registry, mandate, solicited: s.solicited }, check) }))
      .addNode("generalista", (s) => ({ route: s.verdict.allowed ? route(s.verdict.topic) : undefined }))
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

  /** `solicited`: Neo asked this sender for a price, so its offers are answers. */
  async receive(env: SignedEnvelope, solicited = false): Promise<GateVerdict & { specialist?: SpecialistId }> {
    const { verdict, route: r } = await standalone(() => this.receiveGraph.invoke({ env, solicited }));
    return verdict.allowed ? { ...verdict, specialist: r?.specialist } : verdict;
  }
}

import { randomUUID, type KeyObject } from "node:crypto";
import type { Llm } from "../llm/claude";
import type { ApprovalGate } from "./approvals";
import type { Bus } from "./bus";
import { bucketOf, decide, type PastDecision, type ProposedAction } from "./decision";
import { inspect, type GateVerdict, type InjectionCheck } from "./gatekeeper";
import { signMessage } from "./identity";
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

/** One per person or business: signs what goes out, inspects and routes what comes in, decides or asks. */
export class Embassy {
  private readonly activeCounterparts = new Set<AgentId>();

  constructor(private readonly deps: EmbassyDeps) {}

  get id(): AgentId {
    return this.deps.card.id;
  }

  send(to: AgentId, partial: Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">): SignedEnvelope {
    this.activeCounterparts.add(to);
    return signMessage({ id: randomUUID(), from: this.id, to, sentAt: new Date().toISOString(), ...partial }, this.deps.privateKey);
  }

  async receive(env: SignedEnvelope): Promise<GateVerdict & { specialist?: SpecialistId }> {
    const { bus, registry, mandate, check, llm } = this.deps;
    const { from, to, type, topic, body } = env.message;
    const verdict = await inspect(env, { registry, mandate, activeCounterparts: this.activeCounterparts }, check);
    if (!verdict.allowed) {
      bus.emit({ kind: "blocked", actor: this.id, data: { from, to, type, topic, body, reasons: verdict.reasons, detail: verdict.detail } });
      return verdict;
    }
    bus.emit({ kind: "message", actor: this.id, data: { from, to, type, topic, body } });
    const r = await route(env.message, llm);
    bus.emit({ kind: "route", actor: this.id, data: r });
    return { ...verdict, specialist: r.specialist };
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
    const d = this.assess(action);
    const approved =
      d.verdict === "act" ||
      (await this.deps.approvals.request({ id: this.approvalId(action), actor: this.id, question, amountPerPerson: action.amountPerPerson }));
    this.record(action, approved);
    return approved;
  }
}

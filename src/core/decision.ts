import type { Mandate } from "./mandate";

export type ActionKind = "accept_slot" | "reserve" | "commit_money" | "share_payment_data" | "pay";

export interface ProposedAction {
  kind: ActionKind;
  amountPerPerson?: number;
  withinPreferences: boolean;
}

export interface PastDecision {
  kind: ActionKind;
  bucket: "within" | "over";
  approved: boolean;
}

export interface Decision {
  pApprove: number;
  threshold: number | null;
  verdict: "act" | "ask";
  reason: string;
}

// null = always ask the human, whatever the probability
const BASE_THRESHOLD: Record<ActionKind, number | null> = {
  accept_slot: 0.7,
  reserve: 0.85,
  commit_money: 0.95,
  share_payment_data: null,
  pay: null,
};

export const bucketOf = (action: ProposedAction, mandate: Mandate): PastDecision["bucket"] =>
  action.amountPerPerson !== undefined && action.amountPerPerson > mandate.autoLimitPerPerson ? "over" : "within";

function prior({ amountPerPerson: amount, withinPreferences: fits }: ProposedAction, m: Mandate): number {
  if (amount === undefined) return fits ? 0.93 : 0.4;
  if (amount <= m.autoLimitPerPerson) return fits ? 0.92 : 0.6;
  if (amount <= m.hardLimitPerPerson) return 0.6;
  return 0.1;
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

export function decide(action: ProposedAction, mandate: Mandate, history: PastDecision[]): Decision {
  const bucket = bucketOf(action, mandate);
  const same = history.filter((h) => h.kind === action.kind && h.bucket === bucket);
  const approvals = same.filter((h) => h.approved).length;
  const pApprove = (prior(action, mandate) * 2 + approvals) / (2 + same.length);

  const base = BASE_THRESHOLD[action.kind];
  if (base === null) return { pApprove, threshold: null, verdict: "ask", reason: `${pct(pApprove)} · siempre pregunta → pregunta` };

  const threshold = Math.min(0.99, Math.max(0.5, base + (0.5 - mandate.autonomy) * 0.1));
  const verdict = pApprove >= threshold ? "act" : "ask";
  return { pApprove, threshold, verdict, reason: `${pct(pApprove)} · umbral ${pct(threshold)} → ${verdict === "act" ? "actúa" : "pregunta"}` };
}

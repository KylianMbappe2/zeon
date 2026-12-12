import type { AgentId } from "./protocol";

export type EventKind =
  | "roster"
  | "message"
  | "blocked"
  | "route"
  | "search"
  | "listing"
  | "filtered"
  | "chosen"
  | "negotiation"
  | "deal"
  | "approval_requested"
  | "approval_resolved"
  | "home_agent"
  | "thinking"
  | "link"
  | "summary"
  | "error"
  | "done";

export interface BusEvent {
  seq: number;
  at: number; // ms since the bus was created
  kind: EventKind;
  actor: AgentId;
  data: Record<string, unknown>;
}

export class Bus {
  private readonly start = Date.now();
  private readonly log: BusEvent[] = [];
  private readonly subscribers = new Set<(e: BusEvent) => void>();

  emit(e: { kind: EventKind; actor: AgentId; data: Record<string, unknown> }): BusEvent {
    const event = { seq: this.log.length + 1, at: Date.now() - this.start, ...e };
    this.log.push(event);
    for (const fn of this.subscribers) fn(event);
    return event;
  }

  subscribe(fn: (e: BusEvent) => void): () => void {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  events(): BusEvent[] {
    return [...this.log];
  }
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function replay(
  events: BusEvent[],
  onEvent: (e: BusEvent) => void,
  opts: { speed: number; sleep?: (ms: number) => Promise<void> },
): Promise<void> {
  const sleep = opts.sleep ?? realSleep;
  for (const [i, e] of events.entries()) {
    if (i > 0) await sleep((e.at - events[i - 1].at) / opts.speed);
    onEvent(e);
  }
}

/** Re-times a recording for watching: no burst faster than minGap, no dead air longer than maxGap, and fixed pauses before some kinds. */
export function pace(
  events: BusEvent[],
  opts: { minGap: number; maxGap: number; before?: Partial<Record<EventKind, number>> },
): BusEvent[] {
  let at = 0;
  return events.map((e, i) => {
    if (i > 0) {
      const gap = Math.min(e.at - events[i - 1].at, opts.maxGap);
      at += Math.max(gap, opts.minGap, opts.before?.[e.kind] ?? 0);
    } else at = e.at;
    return { ...e, at };
  });
}

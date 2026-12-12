import type { Bus } from "./bus";
import type { AgentId } from "./protocol";

export interface ApprovalGate {
  /** `yes`: what the affirmative button says, when it is not the usual. */
  request(q: { id: string; actor: AgentId; question: string; yes?: string }): Promise<boolean>;
  resolve(id: string, approved: boolean): boolean;
  /** Nobody is left to answer: settle what is pending, and anything asked later, as "no". */
  close(): void;
}

/** Asks the human; silence counts as "no" after timeoutMs. `policy` answers by itself (tests, replay). */
export function createApprovalGate(bus: Bus, opts: { timeoutMs: number; policy?: (id: string) => boolean | undefined }): ApprovalGate {
  const pending = new Map<string, (approved: boolean, byTimeout: boolean) => void>();
  let closed = false;

  return {
    request(q) {
      bus.emit({ kind: "approval_requested", actor: q.actor, data: { ...q } });
      return new Promise((resolve) => {
        const timer = setTimeout(() => settle(false, true), opts.timeoutMs);
        function settle(approved: boolean, byTimeout: boolean) {
          clearTimeout(timer);
          pending.delete(q.id);
          bus.emit({ kind: "approval_resolved", actor: q.actor, data: { id: q.id, approved, byTimeout } });
          resolve(approved);
        }
        pending.set(q.id, settle);
        if (closed) return settle(false, true);
        const auto = opts.policy?.(q.id);
        if (auto !== undefined) settle(auto, false);
      });
    },
    resolve(id, approved) {
      const settle = pending.get(id);
      settle?.(approved, false);
      return settle !== undefined;
    },
    close() {
      closed = true;
      for (const settle of [...pending.values()]) settle(false, true);
    },
  };
}

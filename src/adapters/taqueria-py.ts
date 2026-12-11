import { z } from "zod";
import type { EnvoyMessage } from "../core/protocol";
import type { ReservationDb } from "../core/specialists/verifier";
import { createTaqueria, TAQUERIA_NAME } from "../scenario/taqueria";

type Reply = Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">;
export type CallInfo = { ms: number; usedFallback: boolean; error?: string };

// What the Python agent may answer. Anything else is treated as a failure.
const PyReply = z.discriminatedUnion("type", [
  z.object({ type: z.literal("counter"), pricePerPerson: z.number().positive().finite() }),
  z.object({ type: z.literal("accept"), pricePerPerson: z.number().positive().finite() }),
  z.object({ type: z.literal("reject") }),
]);

/**
 * Tacos El Güero's own agent, a LangGraph graph in Python (agents/taqueria), reached over local HTTP.
 * It only decides; this side books the table, once. If it is down or answers nonsense, the scripted
 * policy answers instead and `onCall` reports the fallback.
 */
export function createPyTaqueria(opts: {
  url: string;
  db: ReservationDb;
  timeoutMs?: number;
  fetch?: typeof fetch;
  onCall?: (info: CallInfo) => void;
}): { vendor: "langgraph"; respond(msg: EnvoyMessage): Promise<Reply> } {
  const doFetch = opts.fetch ?? fetch;
  const scripted = createTaqueria(opts.db);
  return {
    vendor: "langgraph",
    async respond(msg) {
      const started = Date.now();
      const { slot, partySize = 0, pricePerPerson } = msg.body;
      let decision: z.infer<typeof PyReply>;
      try {
        const res = await doFetch(`${opts.url}/respond`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: msg.type, body: { slot, partySize, pricePerPerson } }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
        });
        if (!res.ok) throw new Error(`la taquería respondió ${res.status}`);
        decision = PyReply.parse(await res.json());
        // It may only accept the price that was actually offered.
        if (decision.type === "accept" && decision.pricePerPerson !== pricePerPerson) throw new Error("aceptó un precio distinto al ofrecido");
      } catch (e) {
        opts.onCall?.({ ms: Date.now() - started, usedFallback: true, error: e instanceof Error ? e.message : String(e) });
        return scripted.respond(msg);
      }
      opts.onCall?.({ ms: Date.now() - started, usedFallback: false });
      const base = { taskId: msg.taskId, topic: "reservation" as const };
      if (decision.type === "counter") return { ...base, type: "counter", body: { slot, partySize, place: TAQUERIA_NAME, pricePerPerson: decision.pricePerPerson } };
      if (decision.type === "accept" && slot) {
        const reservationId = await opts.db.create({ slot, partySize, pricePerPerson: decision.pricePerPerson });
        return { ...base, type: "accept", body: { slot, partySize, pricePerPerson: decision.pricePerPerson, reservationId, place: TAQUERIA_NAME } };
      }
      return { ...base, type: "reject", body: { slot, partySize, pricePerPerson } };
    },
  };
}

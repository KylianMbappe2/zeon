import { z } from "zod";
import type { OrderDb } from "../core/specialists/verifier";
import { createShop, type Shop, type ShopAgent } from "../scenario/tiendas";

export type CallInfo = { ms: number; usedFallback: boolean; error?: string };

// What the Python agent may answer. Anything else is treated as a failure.
const PyReply = z.discriminatedUnion("type", [
  z.object({ type: z.literal("counter"), price: z.number().positive().finite() }),
  z.object({ type: z.literal("accept"), price: z.number().positive().finite() }),
  z.object({ type: z.literal("reject") }),
]);

/**
 * The shop's pricing policy, a LangGraph graph in Python (agents/tienda), reached over local HTTP.
 * It only decides; this side writes the order, once. If it is down or answers nonsense, the scripted
 * policy answers instead and `onCall` reports the fallback.
 */
export function createPyShop(opts: {
  url: string;
  shop: Shop;
  db: OrderDb;
  timeoutMs?: number;
  fetch?: typeof fetch;
  onCall?: (info: CallInfo) => void;
}): ShopAgent {
  const doFetch = opts.fetch ?? fetch;
  const { shop, db } = opts;
  const scripted = createShop(shop, db);
  return {
    async respond(msg) {
      const started = Date.now();
      const { price } = msg.body;
      let decision: z.infer<typeof PyReply>;
      try {
        const res = await doFetch(`${opts.url}/respond`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: msg.type, body: { price } }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
        });
        if (!res.ok) throw new Error(`la tienda respondió ${res.status}`);
        decision = PyReply.parse(await res.json());
        // It may only accept the price that was actually offered.
        if (decision.type === "accept" && decision.price !== price) throw new Error("aceptó un precio distinto al ofrecido");
      } catch (e) {
        opts.onCall?.({ ms: Date.now() - started, usedFallback: true, error: e instanceof Error ? e.message : String(e) });
        return scripted.respond(msg);
      }
      opts.onCall?.({ ms: Date.now() - started, usedFallback: false });
      const base = { taskId: msg.taskId, topic: "purchase" as const };
      if (decision.type === "counter") {
        return { ...base, type: "counter", body: { product: shop.product, price: decision.price, deliveryDays: shop.deliveryDays, text: shop.text } };
      }
      if (decision.type === "accept") {
        return { ...base, type: "accept", body: { price: decision.price, orderId: await db.create({ shop: shop.id, product: shop.product, price: decision.price }) } };
      }
      return { ...base, type: "reject", body: { price } };
    },
  };
}

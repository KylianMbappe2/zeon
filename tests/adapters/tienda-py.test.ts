import { describe, expect, it, vi } from "vitest";
import { createPyShop } from "../../src/adapters/tienda-py";
import type { EnvoyMessage } from "../../src/core/protocol";
import { createOrderDb } from "../../src/core/specialists/verifier";
import { createShop, ESENCIA } from "../../src/scenario/tiendas";

const msg = (type: EnvoyMessage["type"], body: EnvoyMessage["body"]): EnvoyMessage => ({ id: "m1", from: "neo", to: "esencia", sentAt: "2026-12-12T00:00:00Z", taskId: "t1", type, topic: "purchase", body });
const answering = (reply: unknown) => vi.fn(async () => new Response(JSON.stringify(reply), { status: 200 }));
const base = { url: "http://py", shop: ESENCIA };

describe("createPyShop", () => {
  it("turns the Python agent's quote into the same reply the scripted shop gives", async () => {
    const db = createOrderDb();
    const t = createPyShop({ ...base, db, fetch: answering({ type: "counter", price: ESENCIA.listPrice }) });
    const m = msg("request", { product: "perfume" });
    expect(await t.respond(m)).toEqual(await createShop(ESENCIA, db).respond(m));
  });

  it("writes the order once on accept, with the price that was offered", async () => {
    const db = createOrderDb();
    const create = vi.spyOn(db, "create");
    const fetch = answering({ type: "accept", price: 1080 });
    const r = await createPyShop({ ...base, db, fetch }).respond(msg("counter", { price: 1080 }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ shop: "esencia", product: ESENCIA.product, price: 1080 });
    expect(r).toMatchObject({ type: "accept", body: { price: 1080, orderId: expect.any(String) } });
    expect(fetch).toHaveBeenCalledWith("http://py/respond", expect.objectContaining({ method: "POST" }));
  });

  it("does not trust an accept at a different price than the one offered", async () => {
    const db = createOrderDb();
    const create = vi.spyOn(db, "create");
    const onCall = vi.fn();
    const r = await createPyShop({ ...base, db, fetch: answering({ type: "accept", price: 1 }), onCall }).respond(msg("counter", { price: 1080 }));
    expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
    expect(r).toMatchObject({ type: "accept", body: { price: 1080 } }); // the scripted policy answered
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("falls back, and says so, when the agent is down, answers an error or makes no sense", async () => {
    const m = msg("request", {});
    const down = vi.fn(async () => { throw new TypeError("fetch failed"); });
    for (const fetch of [down, vi.fn(async () => new Response("boom", { status: 500 })), answering({ type: "steal", price: 0 })]) {
      const onCall = vi.fn();
      expect(await createPyShop({ ...base, db: createOrderDb(), fetch, onCall }).respond(m)).toEqual(await createShop(ESENCIA, createOrderDb()).respond(m));
      expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
    }
  });
});

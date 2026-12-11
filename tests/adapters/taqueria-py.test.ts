import { describe, expect, it, vi } from "vitest";
import { createPyTaqueria } from "../../src/adapters/taqueria-py";
import type { EnvoyMessage } from "../../src/core/protocol";
import { createReservationDb } from "../../src/core/specialists/verifier";
import { createTaqueria } from "../../src/scenario/taqueria";

const SLOT = "2026-12-18T20:00";
const msg = (type: EnvoyMessage["type"], body: EnvoyMessage["body"]): EnvoyMessage =>
  ({ id: "m1", from: "ana", to: "taqueria", sentAt: "2026-12-11T00:00:00Z", taskId: "t1", type, topic: "reservation", body }) as EnvoyMessage;
const answering = (reply: unknown) => vi.fn(async () => new Response(JSON.stringify(reply), { status: 200 }));

describe("createPyTaqueria", () => {
  it("turns the Python agent's quote into the same reply the scripted taquería gives", async () => {
    const db = createReservationDb();
    const t = createPyTaqueria({ url: "http://py", db, fetch: answering({ type: "counter", pricePerPerson: 350, place: "Tacos El Güero" }) });
    const m = msg("request", { slot: SLOT, partySize: 4, place: "tacos" });
    expect(await t.respond(m)).toEqual(await createTaqueria(db).respond(m));
    expect(t.vendor).toBe("langgraph");
  });

  it("books once on accept, with the price that was offered", async () => {
    const db = createReservationDb();
    const create = vi.spyOn(db, "create");
    const fetch = answering({ type: "accept", pricePerPerson: 270, place: "Tacos El Güero" });
    const r = await createPyTaqueria({ url: "http://py", db, fetch }).respond(msg("counter", { slot: SLOT, partySize: 4, pricePerPerson: 270 }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ slot: SLOT, partySize: 4, pricePerPerson: 270 });
    expect(r).toMatchObject({ type: "accept", body: { slot: SLOT, partySize: 4, pricePerPerson: 270, place: "Tacos El Güero" } });
    expect(typeof r.body.reservationId).toBe("string");
    expect(fetch).toHaveBeenCalledWith("http://py/respond", expect.objectContaining({ method: "POST" }));
  });

  it("falls back to the scripted taquería when the Python agent is down, and says so", async () => {
    const onCall = vi.fn();
    const fetch = vi.fn(async () => { throw new TypeError("fetch failed"); });
    const m = msg("request", { slot: SLOT, partySize: 4 });
    const r = await createPyTaqueria({ url: "http://py", db: createReservationDb(), fetch, onCall }).respond(m);
    expect(r).toEqual(await createTaqueria(createReservationDb()).respond(m));
    expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
  });

  it("does not trust an accept at a different price than the one offered", async () => {
    const db = createReservationDb();
    const create = vi.spyOn(db, "create");
    const onCall = vi.fn();
    const fetch = answering({ type: "accept", pricePerPerson: 1, place: "Tacos El Güero" });
    const r = await createPyTaqueria({ url: "http://py", db, fetch, onCall }).respond(msg("counter", { slot: SLOT, partySize: 4, pricePerPerson: 270 }));
    expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
    expect(r).toMatchObject({ type: "accept", body: { pricePerPerson: 270 } }); // the scripted policy answered
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("falls back on a non-200 answer or a reply that does not parse", async () => {
    const m = msg("request", { slot: SLOT, partySize: 4 });
    for (const fetch of [vi.fn(async () => new Response("boom", { status: 500 })), answering({ type: "steal", pricePerPerson: 0 })]) {
      const onCall = vi.fn();
      await createPyTaqueria({ url: "http://py", db: createReservationDb(), fetch, onCall }).respond(m);
      expect(onCall).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
    }
  });
});

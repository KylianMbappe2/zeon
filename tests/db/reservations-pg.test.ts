import { afterAll, expect, test } from "vitest";
import { verifyReservation } from "../../src/core/specialists/verifier";
import { getSql } from "../../src/db/client";
import { createPgReservationDb } from "../../src/db/reservations-pg";

process.env.DATABASE_URL ??= "postgres://zeon:zeon@localhost:5432/zeon";
const db = createPgReservationDb(getSql());
afterAll(() => getSql().end());

test("create y get contra Postgres", async () => {
  const r = { slot: "2026-12-18T20:00", partySize: 4, pricePerPerson: 280 };
  const id = await db.create(r);
  expect(await db.get(id)).toEqual(r);
  expect(await db.get("no-existe")).toBeUndefined();
  expect((await verifyReservation(db, id, r)).ok).toBe(true);
});

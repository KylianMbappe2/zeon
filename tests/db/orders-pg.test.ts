import { afterAll, expect, test } from "vitest";
import { verifyOrder } from "../../src/core/specialists/verifier";
import { getSql } from "../../src/db/client";
import { createPgOrderDb } from "../../src/db/orders-pg";

process.env.DATABASE_URL ??= "postgres://zeon:zeon@localhost:5432/zeon";
const db = createPgOrderDb(getSql());
afterAll(() => getSql().end());

test("create y get contra Postgres", async () => {
  const o = { shop: "esencia", product: "Ámbar Nocturno 100 ml", price: 1080 };
  const id = await db.create(o);
  expect(await db.get(id)).toEqual(o);
  expect(await db.get("no-existe")).toBeUndefined();
  expect((await verifyOrder(db, id, o)).ok).toBe(true);
});

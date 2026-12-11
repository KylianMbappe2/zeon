import { afterAll, expect, test } from "vitest";
import { getSql } from "../../src/db/client";
import { saveRun } from "../../src/db/runs";

process.env.DATABASE_URL ??= "postgres://zeon:zeon@localhost:5432/zeon";
afterAll(() => getSql().end());

test("saveRun guarda los eventos como jsonb", async () => {
  const id = `test-${Date.now()}`;
  await saveRun(getSql(), { id, mode: "live", events: [{ seq: 1, at: 0, kind: "done", actor: "ana", data: { ok: true } }] });
  const [row] = await getSql()`select events from runs where id = ${id}`;
  expect(row.events[0]).toMatchObject({ kind: "done", data: { ok: true } });
});

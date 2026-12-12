import { expect, test } from "vitest";
import { loadMandate, MandateSchema } from "../../src/core/mandate";

test("loadMandate('ana') trae sus límites y contactos", () => {
  const m = loadMandate("ana");
  expect(m.autoLimit).toBe(1200);
  expect(m.hardLimit).toBe(1600);
  expect(m.contacts).toEqual(expect.arrayContaining(["muse", "luis"]));
});

test("autonomy fuera de 0–1 es rechazada", () => {
  const ok = { ...loadMandate("ana") };
  expect(MandateSchema.safeParse(ok).success).toBe(true);
  expect(MandateSchema.safeParse({ ...ok, autonomy: 2 }).success).toBe(false);
});

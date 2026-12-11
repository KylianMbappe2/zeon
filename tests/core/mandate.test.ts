import { expect, test } from "vitest";
import { loadMandate, MandateSchema } from "../../src/core/mandate";

test("loadMandate('ana') trae sus límites y contactos", () => {
  const m = loadMandate("ana");
  expect(m.autoLimitPerPerson).toBe(300);
  expect(m.hardLimitPerPerson).toBe(400);
  expect(m.contacts).toEqual(expect.arrayContaining(["luis", "sofi", "taqueria"]));
});

test("autonomy fuera de 0–1 es rechazada", () => {
  const ok = { ...loadMandate("ana") };
  expect(MandateSchema.safeParse(ok).success).toBe(true);
  expect(MandateSchema.safeParse({ ...ok, autonomy: 2 }).success).toBe(false);
});

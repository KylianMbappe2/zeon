import { expect, test } from "vitest";
import { loadSkill } from "../../src/llm/skills";

test("loadSkill devuelve el cuerpo sin frontmatter", () => {
  const body = loadSkill("negociador");
  expect(body.startsWith("---")).toBe(false);
  expect(body).toContain("nunca reveles tu límite");
});

test.each(["generalista", "portero", "negociador", "coordinador", "notario"])("existe la skill %s", (name) => {
  expect(loadSkill(name).length).toBeGreaterThan(50);
});

test("loadSkill de una skill inexistente lanza error", () => {
  expect(() => loadSkill("inexistente")).toThrow();
});

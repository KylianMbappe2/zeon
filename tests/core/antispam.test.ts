import { expect, test } from "vitest";
import { createAntispam } from "../../src/core/specialists/antispam";
import { fakeLlm } from "../helpers/fake-llm";

test("el antispam lee el texto con su propia skill y responde solo con etiquetas", async () => {
  let system = "";
  const review = createAntispam(
    fakeLlm((s) => {
      system = s;
      return { category: "phishing", topic: "precio", why: "pide la tarjeta con prisa" };
    }),
  );
  expect(await review("¡Paga ya con tarjeta!")).toEqual({ category: "phishing", topic: "precio", why: "pide la tarjeta con prisa" });
  expect(system).toContain("# Antispam");
});

test("una etiqueta fuera de la lista no pasa", async () => {
  const review = createAntispam(fakeLlm(() => ({ category: "quizá", topic: "otro", why: "" })));
  await expect(review("hola")).rejects.toThrow();
});

test("solo si Neo preguntó el precio, el antispam sabe que una oferta es una respuesta", async () => {
  const systems: string[] = [];
  const check = createAntispam(fakeLlm((system) => { systems.push(system); return { category: "limpio", topic: "precio", why: "" }; }));
  await check("Te lo dejo en $900.");
  await check("Te lo dejo en $900.", true);
  expect(systems.map((s) => s.includes("Neo le preguntó el precio"))).toEqual([false, true]);
});

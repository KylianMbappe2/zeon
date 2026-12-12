import { expect, test } from "vitest";
import { summarize } from "../../src/core/specialists/notary";
import { fakeLlm } from "../helpers/fake-llm";

const facts = { product: "Perfume", store: "Sears", price: 1080 as number | null, discarded: 2, blocked: 1 };
const broken = fakeLlm(() => {
  throw new Error("sin red");
});

test("respaldo con plantilla, con y sin precio", async () => {
  expect(await summarize(facts, broken)).toEqual({ usedFallback: true, text: "Perfume en Sears por $1,080. Descarté 2 resultados y frené 1 aviso." });
  expect((await summarize({ ...facts, price: null }, broken)).text).toContain("con el precio por confirmar");
});

test("con dos links nombra las dos tiendas y exige el precio que sí se vio", async () => {
  const two = { ...facts, price: null, also: { store: "Amazon", price: 1990 } };
  expect((await summarize(two, broken)).text).toBe("Perfume en Sears, con el precio por confirmar, y en Amazon por $1,990. Descarté 2 resultados y frené 1 aviso.");
  expect((await summarize(two, fakeLlm(() => ({ text: "Dos links, uno en $1,099." })))).usedFallback).toBe(true);
});

test("un trato va primero y su precio es el que no puede faltar", async () => {
  const dealt = { ...facts, deal: { store: "Bazar Demo", price: 950 } };
  expect((await summarize(dealt, broken)).text).toMatch(/^Acordé \$950 con Bazar Demo\. Perfume en Sears/);
  expect((await summarize(dealt, fakeLlm(() => ({ text: "Perfume en Sears por $1,080." })))).usedFallback).toBe(true);
});

test("acepta el precio con o sin coma, y descarta un resumen con otro precio", async () => {
  for (const text of ["Listo por $1,080.", "Listo por $1080."]) expect(await summarize(facts, fakeLlm(() => ({ text })))).toEqual({ text, usedFallback: false });
  expect((await summarize(facts, fakeLlm(() => ({ text: "Listo por $950." })))).usedFallback).toBe(true);
});

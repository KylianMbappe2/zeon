import { describe, expect, test } from "vitest";
import { summarize } from "../../src/core/specialists/notary";
import { createOrderDb, verifyOrder } from "../../src/core/specialists/verifier";
import { fakeLlm } from "../helpers/fake-llm";

const broken = fakeLlm(() => {
  throw new Error("sin red");
});

describe("verificador", () => {
  const expected = { shop: "esencia", product: "Ámbar Nocturno", price: 1080 };

  test("ok, id inexistente, precio distinto y otro producto", async () => {
    const db = createOrderDb();
    const id = await db.create(expected);
    expect((await verifyOrder(db, id, expected)).ok).toBe(true);
    expect((await verifyOrder(db, "nope", expected)).ok).toBe(false);
    expect((await verifyOrder(db, id, { ...expected, price: 1350 })).ok).toBe(false);
    expect((await verifyOrder(db, id, { ...expected, product: "otro" })).ok).toBe(false);
  });
});

describe("notario", () => {
  const facts = { product: "Ámbar Nocturno", shop: "Esencia Norte", price: 1080, verified: true, blocked: 5 };

  test("respaldo con plantilla", async () => {
    expect(await summarize(facts, broken)).toEqual({ usedFallback: true, text: "Ámbar Nocturno en Esencia Norte por $1,080, apartado y verificado. Frené 5 intentos." });
  });

  test("acepta el precio con o sin coma, y descarta un resumen con otro precio", async () => {
    for (const text of ["Listo por $1,080.", "Listo por $1080."]) expect(await summarize(facts, fakeLlm(() => ({ text })))).toEqual({ text, usedFallback: false });
    expect((await summarize(facts, fakeLlm(() => ({ text: "Listo por $950." })))).usedFallback).toBe(true);
  });
});

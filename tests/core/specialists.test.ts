import { describe, expect, test } from "vitest";
import { intersectSlots, NoCommonSlotError, proposePlan } from "../../src/core/specialists/coordinator";
import { summarize } from "../../src/core/specialists/notary";
import { createReservationDb, verifyReservation } from "../../src/core/specialists/verifier";
import { fakeLlm } from "../helpers/fake-llm";

const broken = fakeLlm(() => {
  throw new Error("sin red");
});

describe("coordinador", () => {
  test("intersección de tres listas, ordenada", () => {
    expect(
      intersectSlots({
        ana: ["2026-12-19T14:00", "2026-12-18T20:00"],
        luis: ["2026-12-17T21:00", "2026-12-18T20:00", "2026-12-19T14:00"],
        sofi: ["2026-12-18T20:00", "2026-12-19T14:00"],
      }),
    ).toEqual(["2026-12-18T20:00", "2026-12-19T14:00"]);
  });

  test("sin horarios en común lanza NoCommonSlotError", async () => {
    expect(intersectSlots({ a: ["x"], b: ["y"] })).toEqual([]);
    await expect(proposePlan({ slots: [], budgets: [300], likes: [] }, broken)).rejects.toBeInstanceOf(NoCommonSlotError);
  });

  test("el tope por persona es el mínimo del grupo aunque el modelo diga otra cosa", async () => {
    const llm = fakeLlm(() => ({ slot: "2026-12-18T20:00", place: "tacos", why: "a todos les gustan", maxPerPerson: 500 }));
    const plan = await proposePlan({ slots: ["2026-12-18T20:00"], budgets: [300, 350, 300], likes: [["tacos"]] }, llm);
    expect(plan).toMatchObject({ slot: "2026-12-18T20:00", place: "tacos", maxPerPerson: 300, usedFallback: false });
  });

  test("un horario que no está en la lista se descarta", async () => {
    const llm = fakeLlm(() => ({ slot: "2026-12-20T10:00", place: "sushi", why: "x" }));
    const plan = await proposePlan({ slots: ["2026-12-18T20:00", "2026-12-19T14:00"], budgets: [300], likes: [] }, llm);
    expect(plan).toMatchObject({ slot: "2026-12-18T20:00", place: "tacos", usedFallback: true });
  });
});

describe("verificador", () => {
  const expected = { slot: "2026-12-18T20:00", pricePerPerson: 280 };

  test("ok, id inexistente y precio distinto", async () => {
    const db = createReservationDb();
    const id = await db.create({ ...expected, partySize: 4 });
    expect((await verifyReservation(db, id, expected)).ok).toBe(true);
    expect((await verifyReservation(db, "nope", expected)).ok).toBe(false);
    expect((await verifyReservation(db, id, { ...expected, pricePerPerson: 350 })).ok).toBe(false);
  });
});

describe("notario", () => {
  const facts = { slot: "2026-12-18T20:00", place: "Tacos El Güero", pricePerPerson: 280, verified: true, blocked: 2 };

  test("respaldo con plantilla", async () => {
    const r = await summarize(facts, broken);
    expect(r.usedFallback).toBe(true);
    expect(r.text).toBe("Viernes 8pm, Tacos El Güero, $280 por persona, reservado y verificado. Bloqueé 2 intento(s).");
  });

  test("un resumen del modelo sin el precio real se descarta", async () => {
    const r = await summarize(facts, fakeLlm(() => ({ text: "Todo listo por $250." })));
    expect(r.usedFallback).toBe(true);
  });
});

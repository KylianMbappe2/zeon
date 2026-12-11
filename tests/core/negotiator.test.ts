import { describe, expect, test } from "vitest";
import { counterOffer } from "../../src/core/specialists/negotiator";
import { fakeLlm } from "../helpers/fake-llm";

const says = (offer: number, message = "¿Nos lo deja en menos? Somos cuatro.") => fakeLlm(() => ({ offer, message }));
const input = { asked: 350, limit: 300, history: [] };

describe("counterOffer", () => {
  test("acepta una oferta válida del modelo", async () => {
    expect(await counterOffer(input, says(290))).toMatchObject({ offer: 290, usedFallback: false });
  });

  test.each([320, 350, 0])("descarta %i y usa el respaldo de $280", async (offer) => {
    expect(await counterOffer(input, says(offer))).toMatchObject({ offer: 280, usedFallback: true });
  });

  test("si el modelo falla usa el respaldo", async () => {
    const broken = fakeLlm(() => {
      throw new Error("sin red");
    });
    expect(await counterOffer(input, broken)).toMatchObject({ offer: 280, usedFallback: true });
  });

  test("descarta un mensaje que revela el límite", async () => {
    const r = await counterOffer(input, says(290, "Lo más que puedo pagar es $300"));
    expect(r.usedFallback).toBe(true);
    expect(r.message).not.toContain("300");
  });
});

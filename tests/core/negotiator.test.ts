import { describe, expect, test } from "vitest";
import { counterOffer, offerFor } from "../../src/core/specialists/negotiator";
import { fakeLlm } from "../helpers/fake-llm";

const input = { asked: 350, limit: 300 };
const writes = (message: string) => fakeLlm(() => ({ message }));

describe("offerFor: la oferta la fija el código", () => {
  test("primera ronda: 90 % del límite, redondeado hacia abajo a decenas", () => {
    expect(offerFor(350, 300)).toBe(270);
  });

  test("segunda ronda: 95 % del límite", () => {
    expect(offerFor(350, 300, 1)).toBe(280);
  });

  test("nunca iguala ni pasa lo que piden", () => {
    expect(offerFor(250, 300)).toBe(240);
  });
});

describe("counterOffer: Claude solo redacta", () => {
  test("usa el mensaje del modelo si trae la oferta", async () => {
    expect(await counterOffer(input, writes("¿Lo dejamos en $270 por persona? Somos 4."))).toEqual({
      offer: 270,
      message: "¿Lo dejamos en $270 por persona? Somos 4.",
      usedFallback: false,
    });
  });

  test("el modelo nunca recibe el límite", async () => {
    let seen = "";
    const spy = fakeLlm((system, user) => {
      seen = `${system}\n${user}`;
      return { message: "¿$270?" };
    });
    await counterOffer(input, spy);
    expect(seen).toContain("270");
    expect(seen).not.toContain("300");
    expect(seen).not.toMatch(/limit/i);
  });

  test.each([
    ["sin la oferta", "¿Nos hacen un descuento?"],
    ["con un precio mayor", "¿$270? Si no, pagamos $300."],
  ])("descarta un mensaje %s y usa la plantilla", async (_, message) => {
    const r = await counterOffer(input, writes(message));
    expect(r).toMatchObject({ offer: 270, usedFallback: true });
    expect(r.message).toContain("$270");
  });

  test("si el modelo falla, misma oferta con plantilla", async () => {
    const broken = fakeLlm(() => {
      throw new Error("sin red");
    });
    expect(await counterOffer(input, broken)).toMatchObject({ offer: 270, usedFallback: true });
  });
});

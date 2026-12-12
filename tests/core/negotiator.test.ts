import { describe, expect, test } from "vitest";
import { counterOffer, offerFor } from "../../src/core/specialists/negotiator";
import { fakeLlm } from "../helpers/fake-llm";

const input = { asked: 1350, limit: 1200 };
const writes = (message: string) => fakeLlm(() => ({ message }));

describe("offerFor: la oferta la fija el código", () => {
  test("primera ronda: 90 % del límite, redondeado hacia abajo a decenas", () => {
    expect(offerFor(1350, 1200)).toBe(1080);
  });

  test("segunda ronda: 95 % del límite", () => {
    expect(offerFor(1350, 1200, 1)).toBe(1140);
  });

  test("nunca iguala ni pasa lo que piden", () => {
    expect(offerFor(250, 300)).toBe(240);
  });
});

describe("counterOffer: Claude solo redacta", () => {
  test("usa el mensaje del modelo si trae la oferta", async () => {
    expect(await counterOffer(input, writes("¿Lo dejamos en $1,080? Lo aparto hoy."))).toEqual({
      offer: 1080,
      message: "¿Lo dejamos en $1,080? Lo aparto hoy.",
      usedFallback: false,
    });
  });

  test("el modelo nunca recibe el límite", async () => {
    let seen = "";
    const spy = fakeLlm((system, user) => {
      seen = `${system}\n${user}`;
      return { message: "¿$1,080?" };
    });
    await counterOffer(input, spy);
    expect(seen).toContain("1080");
    expect(seen).not.toContain("1200");
    expect(seen).not.toMatch(/limit/i);
  });

  test.each([
    ["sin la oferta", "¿Nos hacen un descuento?"],
    ["con un precio mayor", "¿$1,080? Si no, pago $1,200."],
  ])("descarta un mensaje %s y usa la plantilla", async (_, message) => {
    const r = await counterOffer(input, writes(message));
    expect(r).toMatchObject({ offer: 1080, usedFallback: true });
    expect(r.message).toContain("$1,080");
  });

  test("si el modelo falla, misma oferta con plantilla", async () => {
    const broken = fakeLlm(() => {
      throw new Error("sin red");
    });
    expect(await counterOffer(input, broken)).toMatchObject({ offer: 1080, usedFallback: true });
  });
});

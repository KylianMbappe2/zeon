import { describe, expect, test } from "vitest";
import { makeOffer, offerFor } from "../../src/core/specialists/negotiator";
import { fakeLlm } from "../helpers/fake-llm";

const input = { product: "freidora Ninja", asked: 1990, limit: 1800, round: 0, market: { price: 1990, store: "Amazon" } };
const writes = (message: string) => fakeLlm(() => ({ message }));

describe("offerFor: la oferta la fija el código", () => {
  test.each([[1990, 1800, 0, 1440], [1990, 1800, 1, 1620], [250, 300, 0, 240]])("piden %i, límite %i, ronda %i → %i", (asked, limit, round, offer) => {
    expect(offerFor(asked, limit, round)).toBe(offer);
  });
});

describe("makeOffer: Claude solo redacta", () => {
  test("usa el mensaje del modelo si trae la oferta; el número de modelo no es un precio", async () => {
    const message = "Vi la freidora Ninja AF101 en $1,990 en Amazon. ¿Me la dejas en $1,440?";
    expect(await makeOffer(input, writes(message))).toEqual({ offer: 1440, message, usedFallback: false });
  });

  test("el modelo nunca recibe el tope de la persona", async () => {
    let seen = "";
    await makeOffer(input, fakeLlm((system, user) => { seen = `${system}\n${user}`; return { message: "¿$1,440?" }; }));
    expect(seen).toContain("$1,440");
    expect(seen).not.toMatch(/1,?800/);
  });

  test.each([["sin la oferta", "¿Me haces un descuento?"], ["con otro precio", "¿$1,440? Puedo llegar a $1,800."]])("descarta un mensaje %s", async (_, message) => {
    const r = await makeOffer(input, writes(message));
    expect(r).toMatchObject({ offer: 1440, usedFallback: true });
    expect(r.message).toContain("$1,440");
    expect(r.message).not.toContain("1,800");
  });

  test("si el modelo falla, misma oferta con plantilla", async () => {
    expect(await makeOffer(input, fakeLlm(() => { throw new Error("sin red"); }))).toMatchObject({ offer: 1440, usedFallback: true });
  });
});

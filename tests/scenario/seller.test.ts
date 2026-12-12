import { describe, expect, test } from "vitest";
import { createScriptedAgent } from "../../src/adapters/home-agent";
import { pricing, sellerReply } from "../../src/scenario/seller";

const says = (price: number, message: string) => createScriptedAgent({ id: "bazar", vendor: "hermes", reply: () => JSON.stringify({ price, message }) });
const turn = { product: "freidora Ninja", ...{ floor: pricing(1990).floor, asked: 1990 }, offer: 1620 };

describe("sellerReply: Hermes decide, la tienda revisa", () => {
  test("respeta el precio que decidió Hermes", async () => {
    expect(pricing(1990)).toEqual({ list: 1990, floor: 1700 });
    expect(await sellerReply(says(1850, "Te la dejo en $1,850."), turn)).toEqual({ price: 1850, text: "Te la dejo en $1,850.", usedFallback: false });
  });

  test.each([
    ["bajo su mínimo", 1620, "Va, $1,620."],
    ["más caro que antes", 2100, "Ahora cuesta $2,100."],
    ["que revela su mínimo", 1850, "$1,850, y mi mínimo es $1,700."],
    ["con otra cifra en el texto", 1850, "Te la dejo en $1,500."],
  ])("si responde algo %s, contesta la política de la tienda", async (_, price, message) => {
    const r = await sellerReply(says(price, message), turn);
    expect(r).toMatchObject({ price: 1850, usedFallback: true });
    expect(r.text).not.toContain("1,700");
  });

  test("sin Hermes, acepta una oferta que llega a su mínimo", async () => {
    expect(await sellerReply(says(0, ""), { ...turn, offer: 1710 })).toMatchObject({ price: 1710, usedFallback: true });
  });
});

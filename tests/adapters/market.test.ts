import { expect, test } from "vitest";
import { createWebMarket } from "../../src/adapters/market";

const wanted = { product: "perfume", maxPrice: 300, site: null };
const market = (seen: string, items: unknown[]) =>
  createWebMarket((onToolResult) => ({
    structured: async ({ schema }) => {
      onToolResult(seen);
      return schema.parse({ items });
    },
  }));
const item = (url: string, price: number | null = null) => ({ title: "Perfume", price, url });

test("solo pasan enlaces que la búsqueda devolvió, una vez cada uno", async () => {
  const out = await market("https://a.mx/1 https://a.mx/2", [item("https://a.mx/1"), item("https://a.mx/1"), item("https://inventado.mx/9")]).search(wanted);
  expect(out.map((i) => i.url)).toEqual(["https://a.mx/1"]);
});

test("un precio que no aparece en la búsqueda se borra, no se muestra", async () => {
  const seen = "https://a.mx/1 a $1,239 MXN; https://a.mx/2 a $349.00; https://a.mx/3";
  const out = await market(seen, [item("https://a.mx/1", 1239), item("https://a.mx/2", 349), item("https://a.mx/3", 23), item("https://a.mx/3?x", 0)]).search(wanted);
  expect(out.map((i) => i.price)).toEqual([1239, 349, null]);
});

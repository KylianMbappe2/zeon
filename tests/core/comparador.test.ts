import { expect, test, vi } from "vitest";
import type { Found } from "../../src/adapters/market";
import { compare } from "../../src/core/specialists/comparador";
import { fakeLlm } from "../helpers/fake-llm";

const at = (host: string, price: number | null = null): Found => ({ title: `perfume en ${host}`, price, url: `https://${host}/p?utm_source=x` });
const all = (label: string) => fakeLlm((_s, user) => ({ items: (JSON.parse(user).items as { i: number }[]).map(({ i }) => ({ i, label })) }));
const reasons = async (found: Found[], llm = all("sirve")) => (await compare("perfume", found, llm)).map((l) => l.reason);

test("el enlace decide antes que el modelo: ni lo inseguro ni lo desconocido llegan a él", async () => {
  const asked = vi.fn();
  const llm = fakeLlm((_s, user) => {
    asked(JSON.parse(user).items);
    return { items: [{ i: 0, label: "sirve" }] };
  });
  const out = await compare("perfume", [at("www.sears.com.mx"), at("tienda-rara.top"), { title: "x", price: 1, url: "http://www.sears.com.mx" }], llm);
  expect(out.map((l) => l.reason)).toEqual([undefined, "tienda_desconocida", "enlace_inseguro"]);
  expect(out[0]).toMatchObject({ store: "Sears", url: "https://www.sears.com.mx/p" });
  expect(asked).toHaveBeenCalledWith([{ i: 0, title: "perfume en www.sears.com.mx", page: "/p" }]);
});

test("otra cosa, manipulación, sin etiqueta o sin modelo: no pasa", async () => {
  const found = [at("www.sears.com.mx")];
  expect(await reasons(found, all("otra_cosa"))).toEqual(["otra_cosa"]);
  expect(await reasons(found, all("manipulacion"))).toEqual(["manipulacion"]);
  expect(await reasons(found, fakeLlm(() => ({ items: [] })))).toEqual(["sin_revisar"]);
  expect(await reasons(found, fakeLlm(() => { throw new Error("sin red"); }))).toEqual(["sin_revisar"]);
});

test("un precio a menos de la mitad de lo normal se descarta; uno barato no", async () => {
  expect(await reasons([at("www.walmart.com.mx", 160), at("www.sears.com.mx", 349), at("www.liverpool.com.mx", 950)])).toEqual(["precio_raro", undefined, undefined]);
  expect(await reasons([at("www.walmart.com.mx", 160), at("www.sears.com.mx", 349), at("otra.mx", 385), at("otra.mx", 400)])).toEqual(["precio_raro", undefined, "tienda_desconocida", "tienda_desconocida"]);
  expect(await reasons([at("www.sanborns.com.mx", 599), at("www.walmart.com.mx", 729), at("www.sears.com.mx", 1239), at("www.liverpool.com.mx", 1773)])).toEqual([undefined, undefined, undefined, undefined]);
});

test("sin enlaces que revisar no se llama al modelo", async () => {
  expect(await reasons([at("raro.top")], fakeLlm(() => { throw new Error("no debía llamarse"); }))).toEqual(["tienda_desconocida"]);
});

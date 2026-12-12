import { describe, expect, test } from "vitest";
import { cleanLink } from "../../src/core/stores";

describe("cleanLink", () => {
  test("quita rastreadores y fragmento, conserva lo demás y dice de quién es", () => {
    expect(cleanLink("https://articulo.mercadolibre.com.mx/MLM-1-x?variation=2&utm_source=x&matt_tool=9&gclid=z#position=3")).toEqual({
      url: "https://articulo.mercadolibre.com.mx/MLM-1-x?variation=2", host: "articulo.mercadolibre.com.mx", store: "Mercado Libre",
    });
  });

  test("un dominio que solo se parece no es la tienda", () => {
    for (const url of ["https://mercadolibre.com.mx.ofertas.top/p/1", "https://mimercadolibre.com.mx/p", "https://xn--mercadolbre-o8a.com.mx/p"]) expect(cleanLink(url)?.store).toBeUndefined();
  });

  test.each(["http://www.sears.com.mx/p", "javascript:alert(1)", "https://user:pw@www.sears.com.mx/p", "https://www.sears.com.mx:8443/p", "no es un enlace"])("no es un enlace seguro: %s", (url) => {
    expect(cleanLink(url)).toBeUndefined();
  });
});

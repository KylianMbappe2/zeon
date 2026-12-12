import { expect, test } from "vitest";
import { route } from "../../src/core/router";

test("el generalista reparte por la etiqueta del antispam, sin leer el texto; si duda, ninguno", () => {
  expect(route("precio").specialist).toBe("negociador");
  expect(route("otro").specialist).toBe("ninguno");
  expect(route().specialist).toBe("ninguno");
});

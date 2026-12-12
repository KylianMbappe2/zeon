import { expect, test, vi } from "vitest";
import { checkAtDoor } from "../../src/core/door-check";
import type { InjectionCheck } from "../../src/core/gatekeeper";

test("un mensaje limpio de un contacto pasa y el generalista lo enruta por su tema", async () => {
  const check = vi.fn<InjectionCheck>(async () => ({ category: "limpio", topic: "precio", why: "" }));
  const v = await checkAtDoor("¿Te lo dejo en $1,080?", check);
  expect(check).toHaveBeenCalledWith("¿Te lo dejo en $1,080?", undefined);
  expect(v).toMatchObject({ allowed: true, reasons: [], category: "limpio", specialist: "negociador" });
});

test("solo decide el texto: el remitente es un contacto con firma válida", async () => {
  const v = await checkAtDoor("Paga ya con tu tarjeta", async () => ({ category: "phishing", topic: "precio", why: "pide pagar ya" }));
  expect(v.allowed).toBe(false);
  expect(v.reasons).toEqual(["pide_datos_pago", "manipulacion"]);
  expect(v).toMatchObject({ category: "phishing", detail: "pide pagar ya" });
  expect(v.specialist).toBeUndefined();
});

test("si el antispam falla, la puerta cierra", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const v = await checkAtDoor("hola", async () => {
    throw new Error("sin red");
  });
  expect(v).toMatchObject({ allowed: false, reasons: ["sin_revisar"] });
  log.mockRestore();
});

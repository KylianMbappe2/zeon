import { expect, test } from "vitest";
import { loadMandate } from "../../src/core/mandate";

test("loadMandate('ana') trae sus contactos", () => {
  expect(loadMandate("ana").contacts).toEqual(expect.arrayContaining(["muse", "luis"]));
});

import { expect, test } from "vitest";
import { endRun, tryStartRun } from "../src/run-lock";

test("solo una corrida a la vez", () => {
  expect(tryStartRun()).toBe(true);
  expect(tryStartRun()).toBe(false);
  endRun();
  expect(tryStartRun()).toBe(true);
  endRun();
});

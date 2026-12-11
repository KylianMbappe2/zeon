import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseMuseJsonl } from "../../src/adapters/muse";

test("parseMuseJsonl saca el texto final del fixture real", () => {
  expect(parseMuseJsonl(readFileSync("tests/fixtures/muse-exec.jsonl", "utf8"))).toContain("hola");
});

test("parseMuseJsonl sin respuesta lanza error", () => {
  expect(() => parseMuseJsonl("")).toThrow();
});

test("una corrida que no terminó bien lanza error", () => {
  const failed = JSON.stringify({ payload_type: "run.terminal.failed", payload: { terminal: "failed", text: null } });
  expect(() => parseMuseJsonl(failed)).toThrow();
});

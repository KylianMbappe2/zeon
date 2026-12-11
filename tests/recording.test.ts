import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { BusEvent } from "../src/core/bus";
import { reduceEvents } from "../src/view/view-state";

test("recordings/demo.json es una corrida completa reproducible", () => {
  const events = JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[];
  expect(events.at(-1)?.kind).toBe("done");
  expect(events.filter((e) => e.kind === "approval_requested")).toHaveLength(1);
  expect(events.filter((e) => e.kind === "blocked")).toHaveLength(2);
  expect(reduceEvents(events).summary).toContain("$280");
});

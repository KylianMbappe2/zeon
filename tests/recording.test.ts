import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { BusEvent } from "../src/core/bus";
import { reduceEvents } from "../src/view/view-state";

test("recordings/demo.json es una corrida completa reproducible", () => {
  const events = JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[];
  expect(events.at(-1)?.kind).toBe("done");
  expect(events.filter((e) => e.kind === "approval_requested")).toHaveLength(1);
  expect(events.filter((e) => e.kind === "blocked")).toHaveLength(2);
  const state = reduceEvents(events);
  const agreed = state.negotiation.agreed;
  expect(typeof agreed).toBe("number");
  expect(state.summary).toContain(`$${agreed}`);
  expect(events.filter((e) => e.kind === "thinking").length).toBeGreaterThanOrEqual(3);
  expect(events.some((e) => e.kind === "home_agent" && (e.data as { usedFallback?: boolean }).usedFallback)).toBe(false);
});

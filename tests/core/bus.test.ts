import { describe, expect, test, vi } from "vitest";
import { Bus, replay, type BusEvent } from "../../src/core/bus";

describe("Bus", () => {
  test("seq crece y events() guarda todo", () => {
    const bus = new Bus();
    expect(bus.emit({ kind: "message", actor: "ana", data: {} }).seq).toBe(1);
    expect(bus.emit({ kind: "done", actor: "ana", data: {} }).seq).toBe(2);
    expect(bus.events().map((e) => e.kind)).toEqual(["message", "done"]);
  });

  test("subscribe recibe y la función devuelta desuscribe", () => {
    const bus = new Bus();
    const fn = vi.fn();
    const off = bus.subscribe(fn);
    bus.emit({ kind: "message", actor: "ana", data: { n: 1 } });
    off();
    bus.emit({ kind: "message", actor: "ana", data: { n: 2 } });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].data).toEqual({ n: 1 });
  });
});

test("replay respeta los huecos divididos entre speed", async () => {
  const ev = (seq: number, at: number): BusEvent => ({ seq, at, kind: "message", actor: "ana", data: {} });
  const sleep = vi.fn(async (_ms: number) => {});
  const seen: number[] = [];
  await replay([ev(1, 100), ev(2, 1100), ev(3, 1500)], (e) => seen.push(e.seq), { speed: 2, sleep });
  expect(seen).toEqual([1, 2, 3]);
  expect(sleep.mock.calls.map((c) => c[0])).toEqual([500, 200]);
});

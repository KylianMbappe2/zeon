import { describe, expect, test, vi } from "vitest";
import { Bus, pace, replay, type BusEvent } from "../../src/core/bus";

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

describe("pace", () => {
  const ev = (seq: number, at: number, kind: BusEvent["kind"] = "message"): BusEvent => ({ seq, at, kind, actor: "ana", data: {} });

  test("estira huecos cortos, recorta los largos y respeta pausas por tipo", () => {
    const out = pace([ev(1, 0), ev(2, 5), ev(3, 20_005), ev(4, 20_010, "approval_resolved")], {
      minGap: 300,
      maxGap: 2500,
      before: { approval_resolved: 2000 },
    });
    expect(out.map((e) => e.at)).toEqual([0, 300, 2800, 4800]);
    expect(out.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
  });
});

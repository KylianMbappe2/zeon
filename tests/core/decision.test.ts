import { describe, expect, test } from "vitest";
import { decide, type PastDecision } from "../../src/core/decision";
import { loadMandate } from "../../src/core/mandate";

const ana = loadMandate("ana");
const reserve = (amount: number) => ({ kind: "reserve" as const, amount, withinPreferences: true });
const approvals = (n: number): PastDecision[] => Array.from({ length: n }, () => ({ kind: "reserve", bucket: "over", approved: true }));

describe("decide (mandato de Ana)", () => {
  test("reserve $1080 actúa", () => {
    const d = decide(reserve(1080), ana, []);
    expect(d.pApprove).toBeCloseTo(0.92);
    expect(d.threshold).toBeCloseTo(0.85);
    expect(d.verdict).toBe("act");
  });

  test("reserve $1350 pregunta", () => {
    const d = decide(reserve(1350), ana, []);
    expect(d.pApprove).toBeCloseTo(0.6);
    expect(d.verdict).toBe("ask");
  });

  test("reserve $1700 (sobre el límite duro) pregunta", () => {
    const d = decide(reserve(1700), ana, []);
    expect(d.pApprove).toBeCloseTo(0.1);
    expect(d.verdict).toBe("ask");
  });

  test.each(["pay", "share_payment_data"] as const)("%s siempre pregunta", (kind) => {
    const d = decide({ kind, amount: 10, withinPreferences: true }, ana, []);
    expect(d.threshold).toBeNull();
    expect(d.verdict).toBe("ask");
  });

  test("el historial aprende: 3 aprobaciones aún pregunta, 6 ya actúa", () => {
    const three = decide(reserve(1350), ana, approvals(3));
    expect(three.pApprove).toBeCloseTo(0.84);
    expect(three.verdict).toBe("ask");
    const six = decide(reserve(1350), ana, approvals(6));
    expect(six.pApprove).toBeCloseTo(0.9);
    expect(six.verdict).toBe("act");
  });

  test("el historial de otra franja no cuenta", () => {
    const within: PastDecision[] = [{ kind: "reserve", bucket: "within", approved: false }];
    expect(decide(reserve(1350), ana, within).pApprove).toBeCloseTo(0.6);
  });

  test("la autonomía mueve el umbral", () => {
    expect(decide(reserve(1080), { ...ana, autonomy: 1 }, []).threshold).toBeCloseTo(0.8);
    expect(decide(reserve(1080), { ...ana, autonomy: 0 }, []).threshold).toBeCloseTo(0.9);
  });
});

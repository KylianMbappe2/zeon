import { describe, expect, test } from "vitest";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus } from "../../src/core/bus";

const q = { id: "a1", actor: "ana", question: "¿Pagas $350?", amountPerPerson: 350 };

describe("ApprovalGate", () => {
  test("resolve(false) da false y emite pedido y resolución", async () => {
    const bus = new Bus();
    const gate = createApprovalGate(bus, { timeoutMs: 1000 });
    const answer = gate.request(q);
    expect(gate.resolve("a1", false)).toBe(true);
    expect(await answer).toBe(false);
    expect(bus.events().map((e) => e.kind)).toEqual(["approval_requested", "approval_resolved"]);
    expect(bus.events()[0].data).toMatchObject({ id: "a1", amountPerPerson: 350 });
    expect(bus.events()[1].data).toMatchObject({ id: "a1", approved: false, byTimeout: false });
  });

  test("resolve de un id desconocido da false", () => {
    expect(createApprovalGate(new Bus(), { timeoutMs: 1000 }).resolve("nope", true)).toBe(false);
  });

  test("sin respuesta cuenta como no al vencer el tiempo", async () => {
    const bus = new Bus();
    expect(await createApprovalGate(bus, { timeoutMs: 20 }).request(q)).toBe(false);
    expect(bus.events()[1].data).toMatchObject({ approved: false, byTimeout: true });
  });

  test("una política responde sola", async () => {
    const bus = new Bus();
    expect(await createApprovalGate(bus, { timeoutMs: 1000, policy: () => true }).request(q)).toBe(true);
    expect(bus.events().map((e) => e.kind)).toEqual(["approval_requested", "approval_resolved"]);
  });

  test("resolver dos veces el mismo id no cambia la respuesta", async () => {
    const gate = createApprovalGate(new Bus(), { timeoutMs: 1000 });
    const answer = gate.request(q);
    gate.resolve("a1", false);
    expect(gate.resolve("a1", true)).toBe(false);
    expect(await answer).toBe(false);
  });

  test("close: si el espectador se fue, lo pendiente y lo que venga cuenta como no", async () => {
    const bus = new Bus();
    const gate = createApprovalGate(bus, { timeoutMs: 60_000 });
    const pending = gate.request({ id: "a1", actor: "ana", question: "¿Acepto?" });
    gate.close();
    expect(await pending).toBe(false);
    expect(await gate.request({ id: "a2", actor: "ana", question: "¿Acepto?" })).toBe(false);
    expect(bus.events().filter((e) => e.kind === "approval_resolved").map((e) => e.data)).toEqual([
      { id: "a1", approved: false, byTimeout: true },
      { id: "a2", approved: false, byTimeout: true },
    ]);
  });
});


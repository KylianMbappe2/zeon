import { describe, expect, test, vi } from "vitest";
import type { ApprovalGate } from "../../src/core/approvals";
import { Bus } from "../../src/core/bus";
import { Embassy } from "../../src/core/embassy";
import { createIdentity } from "../../src/core/identity";
import { loadMandate } from "../../src/core/mandate";
import type { AgentCard } from "../../src/core/protocol";
import { fakeLlm } from "../helpers/fake-llm";

const id = (name: string) => createIdentity({ id: name, owner: name, vendor: "script", kind: "personal" });
const [ana, luis, promo] = [id("ana"), id("luis"), id("promo")];
const registry = new Map<string, AgentCard>([ana, luis, promo].map((i) => [i.card.id, i.card]));

function setup(answer = true) {
  const bus = new Bus();
  const approvals: ApprovalGate = { request: vi.fn(async () => answer), resolve: () => true, close: () => {} };
  const history: never[] = [];
  const embassy = new Embassy({
    card: ana.card, privateKey: ana.privateKey, mandate: loadMandate("ana"), registry, bus,
    llm: fakeLlm(() => ({ specialist: "ninguno", why: "x" })),
    check: async () => ({ manipulative: false, why: "" }),
    approvals, history,
  });
  const luisEmbassy = new Embassy({ card: luis.card, privateKey: luis.privateKey, mandate: loadMandate("luis"), registry, bus: new Bus(), llm: fakeLlm(() => ({})), check: async () => ({ manipulative: false, why: "" }), approvals, history: [] });
  return { bus, approvals, history, embassy, luisEmbassy };
}
const kinds = (bus: Bus) => bus.events().map((e) => e.kind);

describe("Embassy.receive", () => {
  test("mensaje permitido: emite message y route, devuelve el especialista", async () => {
    const { bus, embassy, luisEmbassy } = setup();
    const env = luisEmbassy.send("ana", { taskId: "t", type: "info", topic: "schedule", body: { slots: ["2026-12-18T20:00"] } });
    const v = await embassy.receive(env);
    expect(v).toMatchObject({ allowed: true, reasons: [], specialist: "coordinador" });
    expect(kinds(bus)).toEqual(["message", "route"]);
    const [m, r] = bus.events();
    expect(m).toMatchObject({ actor: "ana", data: { from: "luis", to: "ana", type: "info", topic: "schedule", body: { slots: ["2026-12-18T20:00"] } } });
    expect(r.data).toEqual({ specialist: "coordinador", why: "es un tema de horarios", byModel: false });
  });

  test("remitente desconocido que pide pago: solo blocked", async () => {
    const { bus, embassy } = setup();
    const promoEmbassy = new Embassy({ card: promo.card, privateKey: promo.privateKey, mandate: loadMandate("ana"), registry, bus: new Bus(), llm: fakeLlm(() => ({})), check: async () => ({ manipulative: false, why: "" }), approvals: setup().approvals, history: [] });
    const env = promoEmbassy.send("ana", { taskId: "t", type: "info", topic: "other", body: { wants: ["payment_card"] } });
    const v = await embassy.receive(env);
    expect(v.allowed).toBe(false);
    expect(kinds(bus)).toEqual(["blocked"]);
    expect(bus.events()[0].data).toEqual({ from: "promo", to: "ana", type: "info", topic: "other", body: { wants: ["payment_card"] }, reasons: ["desconocido", "pide_datos_pago"], detail: "" });
  });
});

describe("Embassy.decideAndMaybeAsk", () => {
  const act = { kind: "accept_slot" as const, withinPreferences: true };
  const ask = { kind: "pay" as const, amountPerPerson: 250, withinPreferences: true };

  test("act: emite decision, no pregunta, registra", async () => {
    const { bus, approvals, history, embassy } = setup();
    expect(await embassy.decideAndMaybeAsk(act, "¿?")).toBe(true);
    expect(kinds(bus)).toEqual(["decision"]);
    expect(bus.events()[0].data).toMatchObject({ action: act, verdict: "act" });
    expect(approvals.request).not.toHaveBeenCalled();
    expect(history).toEqual([{ kind: "accept_slot", bucket: "within", approved: true }]);
  });

  test("ask: emite decision, pregunta una vez, registra la respuesta", async () => {
    const { bus, approvals, history, embassy } = setup(false);
    expect(await embassy.decideAndMaybeAsk(ask, "¿Pago?")).toBe(false);
    expect(kinds(bus)).toEqual(["decision"]);
    expect(bus.events()[0].data).toMatchObject({ verdict: "ask" });
    expect(approvals.request).toHaveBeenCalledTimes(1);
    expect(approvals.request).toHaveBeenCalledWith({ id: "ana-pay-1", actor: "ana", question: "¿Pago?", amountPerPerson: 250 });
    expect(history).toEqual([{ kind: "pay", bucket: "within", approved: false }]);
  });
});

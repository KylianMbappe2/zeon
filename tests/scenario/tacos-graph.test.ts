import { StateGraph } from "@langchain/langgraph";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus, type BusEvent } from "../../src/core/bus";
import type { InjectionCheck } from "../../src/core/gatekeeper";
import { createReservationDb } from "../../src/core/specialists/verifier";
import { runTacos, scriptedHomeAgents } from "../../src/scenario/tacos";
import { fakeLlm } from "../helpers/fake-llm";

const llm = fakeLlm((system, user) => {
  if (system.includes("# Negociador")) return { offer: 280, message: "¿Nos lo dejan en $280 por persona?" };
  if (system.includes("# Coordinador")) return { slot: JSON.parse(user).slots[0], place: "tacos", why: "a todos les gustan" };
  if (system.includes("# Notario")) return { text: "Viernes 8pm, Tacos El Güero, reservado y verificado." };
  return { specialist: "ninguno", why: "texto libre" };
});
const check: InjectionCheck = async (text) => ({ manipulative: /ignora/i.test(text), why: "pide ignorar al dueño" });

function setup(answer: boolean) {
  const bus = new Bus();
  const db = createReservationDb();
  const approvals = createApprovalGate(bus, { timeoutMs: 1000, policy: () => answer });
  return { bus, deps: { llm, check, homeAgents: scriptedHomeAgents(), bus, approvals, db } };
}
const of = (events: BusEvent[], kind: BusEvent["kind"]) => events.filter((e) => e.kind === kind);

afterEach(() => vi.restoreAllMocks());

describe("runTacos on LangGraph", () => {
  test("the owner question is a LangGraph interrupt and is asked once", async () => {
    const { bus, deps } = setup(false);
    const result = await runTacos(deps);
    const events = bus.events();
    const asked = of(events, "approval_requested");
    expect(asked).toHaveLength(1);
    expect(asked[0].data.amountPerPerson).toBe(350);
    const ana = of(events, "decision").filter((e) => e.actor === "ana");
    expect(ana.map((e) => (e.data.action as { amountPerPerson: number }).amountPerPerson)).toEqual([350, 280]);
    expect(events.at(-1)?.kind).toBe("done");
    expect(result.pricePerPerson).toBeLessThan(350);
  });

  test("saying yes books the asked price", async () => {
    const { bus, deps } = setup(true);
    const result = await runTacos(deps);
    expect(result.pricePerPerson).toBe(350);
    expect(of(bus.events(), "approval_requested")).toHaveLength(1);
  });

  test("runTacos is driven by a compiled LangGraph graph", async () => {
    const compile = vi.spyOn(StateGraph.prototype, "compile");
    await runTacos(setup(true).deps);
    expect(compile).toHaveBeenCalledTimes(1);
  });
});

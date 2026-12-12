import { StateGraph } from "@langchain/langgraph";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createScriptedAgent } from "../../src/adapters/home-agent";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus, type BusEvent } from "../../src/core/bus";
import type { InjectionCheck } from "../../src/core/gatekeeper";
import { createReservationDb } from "../../src/core/specialists/verifier";
import { runTacos, scriptedHomeAgents } from "../../src/scenario/tacos";
import { fakeLlm } from "../helpers/fake-llm";

const llm = fakeLlm((system, user) => {
  if (system.includes("# Negociador")) return { message: "¿Nos lo dejan en $270 por persona?" };
  if (system.includes("# Coordinador")) return { slot: JSON.parse(user).slots[0], place: "tacos", why: "a todos les gustan" };
  if (system.includes("# Notario")) return { text: "Viernes 8pm, Tacos El Güero, reservado y verificado." };
  return { specialist: "ninguno", why: "texto libre" };
});
const check: InjectionCheck = async (text) => ({ category: /ignora/i.test(text) ? "inyeccion" : "limpio", topic: "otro", why: "pide ignorar al dueño" });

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
    expect(ana.map((e) => (e.data.action as { amountPerPerson: number }).amountPerPerson)).toEqual([350, 270]);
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
    expect(compile).toHaveBeenCalledTimes(7); // the dinner graph + two per embassy (receive, decide)
  });

  test("a taquería that never confirms a reservation rejects with the same error", async () => {
    const { deps } = setup(true);
    const db = { ...deps.db, create: async () => "" };
    await expect(runTacos({ ...deps, db })).rejects.toThrow("la taquería no aceptó ninguna oferta");
  });

  test("Ana refusing her own counter-offer rejects with the same error", async () => {
    // A Thursday is outside Ana's preferences, so every price needs her approval; she says no to all.
    const { deps } = setup(false);
    const thursday = (id: string) => createScriptedAgent({ id, vendor: "script", reply: (p) => JSON.stringify(p.startsWith("HORARIOS") ? { slots: ["2026-12-17T21:00"] } : { invitees: ["luis", "sofi"] }) });
    const homeAgents = { ana: thursday("ana"), luis: thursday("luis"), sofi: thursday("sofi") };
    await expect(runTacos({ ...deps, homeAgents })).rejects.toThrow(/Ana no aceptó \$\d+/);
  });
});

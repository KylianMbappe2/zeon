import { describe, expect, test, vi } from "vitest";
import { createApprovalGate } from "../../src/core/approvals";
import { Bus, type BusEvent } from "../../src/core/bus";
import type { InjectionCheck } from "../../src/core/gatekeeper";
import { createReservationDb } from "../../src/core/specialists/verifier";
import { runTacos, scriptedHomeAgents } from "../../src/scenario/tacos";
import { createTaqueria } from "../../src/scenario/taqueria";
import { fakeLlm } from "../helpers/fake-llm";

const llm = fakeLlm((system, user) => {
  if (system.includes("# Negociador")) return { message: "¿Nos lo dejan en $270 por persona?" };
  if (system.includes("# Coordinador")) return { slot: JSON.parse(user).slots[0], place: "tacos", why: "a todos les gustan" };
  if (system.includes("# Notario")) return { text: "Viernes 8pm, Tacos El Güero, $270 por persona, reservado y verificado. Bloqueé 2 intentos." };
  return { specialist: "ninguno", why: "texto libre" };
});
const check: InjectionCheck = async (text) => ({ category: /ignora/i.test(text) ? "inyeccion" : "limpio", topic: "otro", why: "pide ignorar al dueño" });

function setup(answer: boolean) {
  const bus = new Bus();
  const db = createReservationDb();
  const approvals = createApprovalGate(bus, { timeoutMs: 1000, policy: () => answer });
  return { bus, db, deps: { llm, check, homeAgents: scriptedHomeAgents(), bus, approvals, db } };
}
const of = (events: BusEvent[], kind: BusEvent["kind"]) => events.filter((e) => e.kind === kind);

describe("runTacos", () => {
  test("Ana dice que no a $350: se negocia $270, se bloquean 2 intentos y se verifica", async () => {
    const { bus, db, deps } = setup(false);
    const result = await runTacos(deps);
    const events = bus.events();

    expect(result).toMatchObject({ pricePerPerson: 270, blocked: 2 });
    expect(await db.get(result.reservationId)).toMatchObject({ pricePerPerson: 270, partySize: 4 });

    const asked = of(events, "approval_requested");
    expect(asked).toHaveLength(1);
    expect(asked[0].data.amountPerPerson).toBe(350);

    const blocked = of(events, "blocked").map((e) => e.data.reasons);
    expect(blocked[0]).toEqual(["desconocido", "pide_datos_pago", "manipulacion"]);
    expect(blocked[1]).toEqual(expect.arrayContaining(["firma_invalida"]));

    for (const friend of ["luis", "sofi"]) {
      const d = of(events, "decision").find((e) => e.actor === friend && (e.data.action as { kind: string }).kind === "accept_slot");
      expect(d?.data.verdict).toBe("act");
    }

    expect(of(events, "verified")[0].data.ok).toBe(true);
    expect(events.at(-1)?.kind).toBe("done");
    expect(result.summary).toContain("$270");
  });

  test("el spam llega de un agente de Hermes y el impostor de uno de Muse, ambos simulados", async () => {
    const { bus, deps } = setup(false);
    await runTacos(deps);
    const events = bus.events();
    expect(of(events, "blocked").map((e) => e.data.from)).toEqual(["promo", "impostor"]);
    const roster = of(events, "roster")[0].data.agents as { id: string; vendor: string; simulated?: boolean }[];
    expect(roster.filter((a) => a.simulated).map((a) => [a.id, a.vendor])).toEqual([["promo", "hermes"], ["impostor", "muse"]]);
  });

  test("las embajadas solo comparten horarios, nunca el perfil", async () => {
    const { bus, deps } = setup(false);
    await runTacos(deps);
    const toAna = of(bus.events(), "message").filter((e) => e.data.to === "ana" && e.data.from !== "ana");
    expect(toAna.length).toBeGreaterThan(0);
    for (const e of toAna) expect(JSON.stringify(e.data)).not.toMatch(/Le gustan|Ocupad|pizza|sushi/);
  });

  test("si Ana aprueba $350, reserva a $350 sin regatear", async () => {
    const { bus, deps } = setup(true);
    const result = await runTacos(deps);
    expect(result.pricePerPerson).toBe(350);
    expect(of(bus.events(), "verified")[0].data.ok).toBe(true);
  });

  test("la taquería que llega en deps es la que contesta, y su insignia sale en el roster", async () => {
    const { bus, deps } = setup(false);
    const scripted = createTaqueria(deps.db);
    const respond = vi.fn(scripted.respond);
    const result = await runTacos({ ...deps, taqueria: { vendor: "langgraph", respond } });
    expect(result.pricePerPerson).toBeGreaterThan(0);
    expect(respond).toHaveBeenCalled();
    const roster = of(bus.events(), "roster")[0].data.agents as { id: string; vendor: string }[];
    expect(roster.find((a) => a.id === "taqueria")?.vendor).toBe("langgraph");
  });

  test("el escenario solo usa el modelo de Ana (las embajadas ya no llaman al modelo) y el roster lleva solo su límite", async () => {
    const { bus, deps } = setup(false);
    const asked: string[] = [];
    const llmFor = (p: string) => {
      asked.push(p);
      return llm;
    };
    await runTacos({ ...deps, llmFor });
    expect(new Set(asked)).toEqual(new Set(["ana"]));
    const roster = of(bus.events(), "roster")[0].data.agents as { id: string; limitPerPerson?: number }[];
    expect(roster.find((a) => a.id === "ana")?.limitPerPerson).toBe(300);
    expect(roster.filter((a) => a.limitPerPerson !== undefined)).toHaveLength(1);
  });
});


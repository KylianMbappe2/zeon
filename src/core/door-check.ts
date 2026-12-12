import { randomUUID } from "node:crypto";
import { inspect, type GateVerdict, type InjectionCheck } from "./gatekeeper";
import { createIdentity, signMessage } from "./identity";
import { loadMandate } from "./mandate";
import type { EnvoyMessage } from "./protocol";
import { route, type SpecialistId } from "./router";

/**
 * "Pon a prueba a Neo": one message through Neo, the real firewall. It comes from Luis, a contact of yours with a
 * valid signature, so only its text decides: the payment rule, then the antispam subagent, then the generalist.
 */
export async function checkAtDoor(text: string, check: InjectionCheck): Promise<GateVerdict & { specialist?: SpecialistId }> {
  const luis = createIdentity({ id: "luis", owner: "Luis", vendor: "claude", kind: "personal" });
  const message: EnvoyMessage = {
    id: randomUUID(), from: "luis", to: "neo", taskId: "prueba-puerta", type: "info", topic: "other", body: { text }, sentAt: new Date().toISOString(),
  };
  const ctx = { registry: new Map([[luis.card.id, luis.card]]), mandate: loadMandate("ana"), activeCounterparts: new Set<string>() };
  const verdict = await inspect(signMessage(message, luis.privateKey), ctx, check);
  return verdict.allowed ? { ...verdict, specialist: route(message, verdict.topic).specialist } : verdict;
}

import { describe, expect, test } from "vitest";
import { createIdentity, signMessage, verifyEnvelope } from "../../src/core/identity";
import type { AgentCard, EnvoyMessage } from "../../src/core/protocol";

const ana = createIdentity({ id: "ana", owner: "Ana", vendor: "muse", kind: "personal" });
const taqueria = createIdentity({ id: "taqueria", owner: "Tacos El Güero", vendor: "script", kind: "business" });
const promo = createIdentity({ id: "promo", owner: "Promo", vendor: "script", kind: "business" });
const registry = new Map<string, AgentCard>([ana, taqueria, promo].map((i) => [i.card.id, i.card]));

const msg = (over: Partial<EnvoyMessage> = {}): EnvoyMessage => ({
  id: "m1",
  from: "ana",
  to: "taqueria",
  taskId: "t1",
  type: "propose",
  topic: "reservation",
  body: { slot: "2026-12-18T20:00", partySize: 4, pricePerPerson: 280 },
  sentAt: "2026-12-14T10:00:00.000Z",
  ...over,
});

describe("verifyEnvelope", () => {
  test("firma válida pasa", () => {
    expect(verifyEnvelope(signMessage(msg(), ana.privateKey), registry)).toBe(true);
  });

  test("mensaje alterado falla", () => {
    const env = signMessage(msg(), ana.privateKey);
    env.message.body.pricePerPerson = 1;
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("suplantación falla", () => {
    const env = signMessage(msg({ from: "taqueria", to: "ana" }), promo.privateKey);
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("remitente fuera del registro falla", () => {
    const env = signMessage(msg({ from: "nadie" }), ana.privateKey);
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("la firma no depende del orden de las llaves", () => {
    const env = signMessage(msg(), ana.privateKey);
    const { body, ...rest } = env.message;
    const reordered = { body: { pricePerPerson: 280, partySize: 4, slot: "2026-12-18T20:00" }, ...rest } as EnvoyMessage;
    expect(verifyEnvelope({ message: reordered, signature: env.signature }, registry)).toBe(true);
  });
});

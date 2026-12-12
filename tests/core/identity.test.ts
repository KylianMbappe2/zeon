import { describe, expect, test } from "vitest";
import { createIdentity, signMessage, verifyEnvelope } from "../../src/core/identity";
import type { AgentCard, EnvoyMessage } from "../../src/core/protocol";

const ana = createIdentity({ id: "ana", owner: "Ana", vendor: "muse", kind: "personal" });
const esencia = createIdentity({ id: "esencia", owner: "Esencia Norte", vendor: "script", kind: "business" });
const promo = createIdentity({ id: "promo", owner: "Promo", vendor: "script", kind: "business" });
const registry = new Map<string, AgentCard>([ana, esencia, promo].map((i) => [i.card.id, i.card]));

const msg = (over: Partial<EnvoyMessage> = {}): EnvoyMessage => ({
  id: "m1",
  from: "ana",
  to: "esencia",
  taskId: "t1",
  type: "propose",
  topic: "purchase",
  body: { product: "perfume", price: 1080 },
  sentAt: "2026-12-14T10:00:00.000Z",
  ...over,
});

describe("verifyEnvelope", () => {
  test("firma válida pasa", () => {
    expect(verifyEnvelope(signMessage(msg(), ana.privateKey), registry)).toBe(true);
  });

  test("mensaje alterado falla", () => {
    const env = signMessage(msg(), ana.privateKey);
    env.message.body.price = 1;
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("suplantación falla", () => {
    const env = signMessage(msg({ from: "esencia", to: "ana" }), promo.privateKey);
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("remitente fuera del registro falla", () => {
    const env = signMessage(msg({ from: "nadie" }), ana.privateKey);
    expect(verifyEnvelope(env, registry)).toBe(false);
  });

  test("la firma no depende del orden de las llaves", () => {
    const env = signMessage(msg(), ana.privateKey);
    const { body, ...rest } = env.message;
    const reordered = { body: { price: 1080, product: "perfume" }, ...rest } as EnvoyMessage;
    expect(verifyEnvelope({ message: reordered, signature: env.signature }, registry)).toBe(true);
  });
});

import { describe, expect, test } from "vitest";
import { route } from "../../src/core/router";
import type { EnvoyMessage } from "../../src/core/protocol";
import { fakeLlm } from "../helpers/fake-llm";

const msg = (type: EnvoyMessage["type"], topic: EnvoyMessage["topic"], body: EnvoyMessage["body"] = {}): EnvoyMessage => ({
  id: "m", from: "x", to: "ana", taskId: "t", type, topic, body, sentAt: "2026-12-14T10:00:00.000Z",
});
const mustNotCall = fakeLlm(() => {
  throw new Error("el modelo no debía llamarse");
});

describe("route", () => {
  test("schedule ⇒ coordinador sin modelo", async () => {
    expect(await route(msg("request", "schedule"), mustNotCall)).toMatchObject({ specialist: "coordinador", byModel: false });
  });

  test.each(["request", "propose", "counter"] as const)("reservation + %s ⇒ negociador sin modelo", async (type) => {
    expect(await route(msg(type, "reservation"), mustNotCall)).toMatchObject({ specialist: "negociador", byModel: false });
  });

  test("reservation + accept ⇒ verificador sin modelo", async () => {
    expect(await route(msg("accept", "reservation"), mustNotCall)).toMatchObject({ specialist: "verificador", byModel: false });
  });

  test("texto libre lo decide el modelo", async () => {
    const llm = fakeLlm(() => ({ specialist: "ninguno", why: "no es una tarea conocida" }));
    expect(await route(msg("info", "other", { text: "¿quieres un seguro?" }), llm)).toMatchObject({ specialist: "ninguno", byModel: true });
  });

  test("si el modelo falla ⇒ ninguno", async () => {
    expect((await route(msg("info", "payment", { text: "x" }), mustNotCall)).specialist).toBe("ninguno");
  });
});

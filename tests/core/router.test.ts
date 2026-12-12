import { describe, expect, test } from "vitest";
import { route } from "../../src/core/router";
import type { EnvoyMessage } from "../../src/core/protocol";

const msg = (type: EnvoyMessage["type"], topic: EnvoyMessage["topic"], body: EnvoyMessage["body"] = {}): EnvoyMessage => ({
  id: "m", from: "x", to: "ana", taskId: "t", type, topic, body, sentAt: "2026-12-14T10:00:00.000Z",
});

describe("route: el generalista reparte en código, sin leer el texto", () => {
  test.each(["request", "propose", "counter"] as const)("purchase + %s ⇒ negociador", (type) => {
    expect(route(msg(type, "purchase"))).toMatchObject({ specialist: "negociador" });
  });

  test("purchase + accept ⇒ verificador", () => {
    expect(route(msg("accept", "purchase"))).toMatchObject({ specialist: "verificador" });
  });

  test.each([
    ["precio", "negociador"],
    ["verificacion", "verificador"],
    ["otro", "ninguno"],
  ] as const)("texto libre con tema %s del antispam ⇒ %s", (topic, specialist) => {
    expect(route(msg("info", "other", { text: "…" }), topic)).toMatchObject({ specialist });
  });

  test("sin tema ⇒ ninguno: no improvisa", () => {
    expect(route(msg("info", "payment")).specialist).toBe("ninguno");
  });
});

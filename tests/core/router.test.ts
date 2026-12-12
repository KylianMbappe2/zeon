import { describe, expect, test } from "vitest";
import { route } from "../../src/core/router";
import type { EnvoyMessage } from "../../src/core/protocol";

const msg = (type: EnvoyMessage["type"], topic: EnvoyMessage["topic"], body: EnvoyMessage["body"] = {}): EnvoyMessage => ({
  id: "m", from: "x", to: "ana", taskId: "t", type, topic, body, sentAt: "2026-12-14T10:00:00.000Z",
});

describe("route: el generalista reparte en código, sin leer el texto", () => {
  test("schedule ⇒ coordinador", () => {
    expect(route(msg("request", "schedule"))).toMatchObject({ specialist: "coordinador" });
  });

  test.each(["request", "propose", "counter"] as const)("reservation + %s ⇒ negociador", (type) => {
    expect(route(msg(type, "reservation"))).toMatchObject({ specialist: "negociador" });
  });

  test("reservation + accept ⇒ verificador", () => {
    expect(route(msg("accept", "reservation"))).toMatchObject({ specialist: "verificador" });
  });

  test.each([
    ["precio", "negociador"],
    ["horario", "coordinador"],
    ["verificacion", "verificador"],
    ["otro", "ninguno"],
  ] as const)("texto libre con tema %s del antispam ⇒ %s", (topic, specialist) => {
    expect(route(msg("info", "other", { text: "…" }), topic)).toMatchObject({ specialist });
  });

  test("sin tema ⇒ ninguno: no improvisa", () => {
    expect(route(msg("info", "payment")).specialist).toBe("ninguno");
  });
});

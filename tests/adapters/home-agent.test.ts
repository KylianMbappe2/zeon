import { describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { createScriptedAgent, extractJson, withFallback, type HomeAgent } from "../../src/adapters/home-agent";

const fallback = createScriptedAgent({ id: "ana", vendor: "script", reply: () => "respaldo" });
const agent = (ask: HomeAgent["ask"]): HomeAgent => ({ id: "ana", vendor: "muse", ask });

describe("withFallback", () => {
  test("un agente colgado cae al respaldo al vencer el tiempo", async () => {
    const onUse = vi.fn();
    const wrapped = withFallback(agent(() => new Promise(() => {})), fallback, 50, onUse);
    expect(await wrapped.ask("hola")).toBe("respaldo");
    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: true }));
  });

  test("un agente rápido no usa el respaldo", async () => {
    const onUse = vi.fn();
    const wrapped = withFallback(agent(async () => "real"), fallback, 50, onUse);
    expect(await wrapped.ask("hola")).toBe("real");
    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ usedFallback: false }));
  });

  test("un agente que falla cae al respaldo", async () => {
    const wrapped = withFallback(agent(async () => { throw new Error("sin sesión"); }), fallback, 50, () => {});
    expect(await wrapped.ask("hola")).toBe("respaldo");
  });
});

describe("extractJson", () => {
  const Slots = z.object({ slots: z.array(z.string()) });

  test("encuentra el objeto entre texto", () => {
    expect(extractJson('Claro, aquí está: {"slots": ["2026-12-18T20:00"]} ¡listo! {otro}', Slots)).toEqual({ slots: ["2026-12-18T20:00"] });
  });

  test("JSON inválido lanza error", () => {
    expect(() => extractJson("no hay json {roto", Slots)).toThrow();
    expect(() => extractJson('{"slots": "no es lista"}', Slots)).toThrow();
  });
});

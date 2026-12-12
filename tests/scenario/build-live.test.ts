import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Bus } from "../../src/core/bus";
import type { Llm } from "../../src/llm/claude";
import { buildLiveDeps } from "../../src/scenario/build-live";

process.env.DATABASE_URL ??= "postgres://zeon:zeon@localhost:5432/zeon"; // postgres.js connects lazily

function setup(museAuthExists = () => false, hermesConfig: () => { provider: string; model: string } | undefined = () => undefined) {
  const bus = new Bus();
  const systems: string[] = [];
  const models: (string | undefined)[] = [];
  const deps = buildLiveDeps(bus, {
    museAuthExists,
    hermesConfig,
    tiendaUrl: () => undefined,
    llmFactory: (onThought, model) => {
      models.push(model);
      return {
        async structured({ system }) {
          onThought("hola");
          systems.push(system);
          return { answer: "{}" } as never;
        },
      } satisfies Llm;
    },
  });
  return { deps, systems, models, thoughts: () => bus.events().filter((e) => e.kind === "thinking").map((e) => [e.actor, e.data.subagent]) };
}
const call = { system: "base", user: "u", schema: z.any() };

describe("buildLiveDeps", () => {
  it("Muse y el negociador piensan en voz alta con su nombre; el resto trabaja callado", async () => {
    const { deps, thoughts } = setup();
    await deps.muse.ask("hola");
    await deps.llm.structured(call);
    await deps.hermes.ask("hola");
    await deps.negotiatorLlm!.structured(call);
    await deps.check("hola").catch(() => {}); // the fake returns no labels
    expect(thoughts()).toEqual([["muse", undefined], ["neo", "negociador"]]);
  });

  it("la instrucción de pensar habla de tú y no menciona JSON", async () => {
    const { deps, systems } = setup();
    await deps.negotiatorLlm!.structured(call);
    expect(systems[0]).toMatch(/^base\n\n/);
    expect(systems[0]).toMatch(/háblale de tú/);
    expect(systems[0]).toMatch(/no menciones JSON/i);
  });

  it("una sesión por papel, y el antispam en haiku", () => {
    expect(setup().models.sort()).toEqual(["haiku", undefined, undefined, undefined, undefined]);
  });

  it("usa Muse solo si hay sesión; si no, la interpreta Claude", () => {
    expect(setup().deps.muse.vendor).toBe("claude");
    expect(setup(() => true).deps.muse.vendor).toBe("muse");
  });

  it("usa Hermes solo si hay proveedor; si no, lo interpreta Claude", () => {
    expect(setup().deps.hermes.vendor).toBe("claude");
    expect(setup(() => false, () => ({ provider: "p", model: "m" })).deps.hermes.vendor).toBe("hermes");
  });

  it("guarda la causa de un fallo en el registro del servidor y la vuelve a lanzar", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = new Error("boom");
    const deps = buildLiveDeps(new Bus(), { museAuthExists: () => false, llmFactory: () => ({ structured: () => Promise.reject(err) }) });
    await expect(deps.negotiatorLlm!.structured(call)).rejects.toBe(err);
    expect(String(warn.mock.calls[0][0])).toMatch(/negociador.*boom/);
    warn.mockRestore();
  });

  it("la tienda de Python solo entra si hay URL", () => {
    const llmFactory = () => ({ structured: async () => ({}) as never });
    expect(buildLiveDeps(new Bus(), { llmFactory, tiendaUrl: () => undefined }).esencia).toBeUndefined();
    expect(buildLiveDeps(new Bus(), { llmFactory, tiendaUrl: () => "http://127.0.0.1:8787" }).esencia).toBeDefined();
  });
});

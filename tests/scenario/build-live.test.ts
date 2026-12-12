import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { Bus } from "../../src/core/bus";
import type { Llm } from "../../src/llm/claude";
import type { ClaudeCodeOptions } from "../../src/llm/claude-code";
import { buildLiveDeps } from "../../src/scenario/build-live";

function setup(museAuthExists = () => false, hermesConfig: () => { provider: string; model: string } | undefined = () => undefined) {
  const bus = new Bus();
  const systems: string[] = [];
  const calls: ClaudeCodeOptions[] = [];
  const deps = buildLiveDeps(bus, {
    museAuthExists,
    hermesConfig,
    llmFactory: (o) => {
      calls.push(o);
      return {
        async structured({ system }) {
          o.onThought?.("hola");
          systems.push(system);
          return { answer: "{}" } as never;
        },
      } satisfies Llm;
    },
  });
  return { deps, systems, calls, thoughts: () => bus.events().filter((e) => e.kind === "thinking").map((e) => e.actor) };
}
const call = { system: "base", user: "u", schema: z.any() };

describe("buildLiveDeps", () => {
  it("Muse piensa en voz alta, de tú y sin hablar de JSON; el resto trabaja callado", async () => {
    const { deps, thoughts, systems } = setup();
    await deps.muse.ask("hola");
    await deps.llm.structured(call);
    await deps.comparador.structured(call);
    await deps.hermes.ask("hola");
    expect(thoughts()).toEqual(["muse"]);
    expect(systems[0]).toMatch(/háblale de tú/);
    expect(systems[0]).toMatch(/no menciones JSON/i);
  });

  it("la búsqueda es la única sesión con una herramienta, y es solo WebSearch", async () => {
    const { deps, calls } = setup();
    expect(calls.some((c) => c.tools)).toBe(false);
    await deps.market.search({ product: "x", maxPrice: null, site: null }).catch(() => {}); // the fake returns no items
    expect(calls.filter((c) => c.tools).map((c) => c.tools)).toEqual([["WebSearch"]]);
  });

  it("usa Muse solo si hay sesión; si no, la interpreta Claude", () => {
    expect(setup().deps.muse.vendor).toBe("claude");
    expect(setup(() => true).deps.muse.vendor).toBe("muse");
  });

  it("usa Hermes solo si hay proveedor; si no, lo interpreta Claude", () => {
    for (const id of ["hermes", "seller"] as const) expect(setup().deps[id].vendor).toBe("claude");
    const { deps } = setup(() => false, () => ({ provider: "p", model: "m" }));
    expect([deps.hermes.vendor, deps.seller.vendor]).toEqual(["hermes", "hermes"]);
  });

  it("guarda la causa de un fallo en el registro del servidor y la vuelve a lanzar", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = new Error("boom");
    const deps = buildLiveDeps(new Bus(), { museAuthExists: () => false, llmFactory: () => ({ structured: () => Promise.reject(err) }) });
    await expect(deps.comparador.structured(call)).rejects.toBe(err);
    expect(String(warn.mock.calls[0][0])).toMatch(/comparador.*boom/);
    warn.mockRestore();
  });
});

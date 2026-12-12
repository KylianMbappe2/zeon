import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createHermesAgent } from "../../src/adapters/hermes";
import { Bus } from "../../src/core/bus";
import type { Llm } from "../../src/llm/claude";
import { buildLiveDeps } from "../../src/scenario/build-live";
import type { Person } from "../../src/scenario/tacos";

process.env.DATABASE_URL ??= "postgres://zeon:zeon@localhost:5432/zeon"; // postgres.js connects lazily


function setup(museAuthExists: (p: Person) => boolean = () => false, hermesConfig: () => { provider: string; model: string } | undefined = () => undefined) {
  const bus = new Bus();
  const events = bus.events.bind(bus);
  const systems: string[] = [];
  let n = 0;
  const models: (string | undefined)[] = [];
  const deps = buildLiveDeps(bus, {
    museAuthExists,
    hermesConfig,
    llmFactory: (onThought, model) => {
      n++;
      models.push(model);
      return {
        async structured({ system }) {
          onThought("hola");
          systems.push(system);
          return {} as never;
        },
      } satisfies Llm;
    },
  });
  return { deps, events, systems, models, count: () => n };
}

describe("buildLiveDeps", () => {
  it("emits thinking per person and appends the think-aloud instruction", async () => {
    const { deps, events, systems } = setup();
    await deps.llmFor!("luis").structured({ system: "base", user: "u", schema: z.any() });
    const t = events().filter((e) => e.kind === "thinking");
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ actor: "luis", data: { text: "hola" } });
    expect(systems[0]).toMatch(/^base\n\n/);
  });

  it.each([["ana", "Ana"], ["luis", "Luis"], ["sofi", "Sofi"]] as const)("%s: the think-aloud rule names her/him and bans JSON talk", async (p, name) => {
    const { deps, systems } = setup();
    await deps.llmFor!(p).structured({ system: "base", user: "u", schema: z.any() });
    expect(systems[0]).toContain(name);
    expect(systems[0]).toMatch(/no menciones JSON/i);
    expect(systems[0]).toMatch(/herramienta de salida estructurada/);
  });

  it("logs the failure reason to the server log and rethrows", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const err = new Error("boom");
      const deps = buildLiveDeps(new Bus(), {
        museAuthExists: () => false,
        llmFactory: () => ({ structured: () => Promise.reject(err) }) satisfies Llm,
      });
      await expect(deps.llmFor!("luis").structured({ system: "s", user: "u", schema: z.any() })).rejects.toBe(err);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toMatch(/luis.*boom/);
    } finally {
      warn.mockRestore();
    }
  });

  it("builds one runtime per person and one per subagent, antispam on haiku", () => {
    const { deps, count, models } = setup();
    const built = count(); // build already made one per person and one per subagent
    deps.llmFor!("luis");
    deps.llmFor!("luis");
    expect(count()).toBe(built);
    expect(built).toBe(5);
    expect(models.filter((m) => m === "haiku")).toHaveLength(1);
  });

  it("the subagents' thinking carries their name", async () => {
    const { deps, events } = setup();
    await deps.negotiatorLlm!.structured({ system: "s", user: "u", schema: z.any() });
    await deps.check("hola").catch(() => {}); // the fake returns no labels
    const tagged = events().filter((e) => e.kind === "thinking").map((e) => e.data.subagent);
    expect(tagged).toEqual(expect.arrayContaining(["negociador", "antispam"]));
  });

  it("picks hermes for luis only when configured, muse for sofi only when auth exists", () => {
    const vendors = (d: ReturnType<typeof setup>["deps"]) => [d.homeAgents.ana.vendor, d.homeAgents.luis.vendor, d.homeAgents.sofi.vendor];
    expect(vendors(setup().deps)).toEqual(["claude", "claude", "claude"]);
    expect(vendors(setup(() => false, () => ({ provider: "p", model: "m" })).deps)).toEqual(["claude", "hermes", "claude"]);
    expect(vendors(setup((p) => p === "sofi", () => ({ provider: "p", model: "m" })).deps)).toEqual(["claude", "hermes", "muse"]);
    expect(vendors(setup(() => true).deps)).toEqual(["claude", "claude", "muse"]);
  });

  it("creates luis's hermes agent with a timeout below the 45s fallback", () => {
    const hermesFactory = vi.fn(createHermesAgent);
    buildLiveDeps(new Bus(), { museAuthExists: () => false, hermesConfig: () => ({ provider: "p", model: "m" }), hermesFactory, llmFactory: () => ({ structured: async () => ({}) as never }) });
    expect(hermesFactory.mock.calls[0][0].timeoutMs).toBeLessThan(45_000);
  });
});

describe("la taquería de Python", () => {
  const llmFactory = () => ({ structured: async () => ({}) as never });
  it("solo entra si hay URL configurada", () => {
    expect(buildLiveDeps(new Bus(), { llmFactory, taqueriaUrl: () => undefined }).taqueria).toBeUndefined();
    expect(buildLiveDeps(new Bus(), { llmFactory, taqueriaUrl: () => "http://127.0.0.1:8787" }).taqueria?.vendor).toBe("langgraph");
  });
});

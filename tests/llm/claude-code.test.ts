import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createClaudeCodeLlm } from "../../src/llm/claude-code";

const fake = join(__dirname, "../helpers/fake-claude.mjs");
const schema = z.object({ offer: z.number(), message: z.string() });
const dir = mkdtempSync(join(tmpdir(), "zeon-test-"));
let n = 0;
const run = (scenario: string, opts: Record<string, unknown> = {}, dump?: string) =>
  createClaudeCodeLlm({ command: process.execPath, args: [fake, scenario, ...(dump ? [dump] : [])], ...opts }).structured({
    system: "reglas",
    user: "hola",
    schema,
  });
const dumpOf = (p: string) => JSON.parse(readFileSync(p, "utf8"));

afterEach(() => vi.unstubAllEnvs());

describe("createClaudeCodeLlm", () => {
  it("ok: resuelve la salida y reporta el pensamiento una vez", async () => {
    const onThought = vi.fn();
    await expect(run("ok", { onThought })).resolves.toEqual({ offer: 270, message: "¿270?" });
    expect(onThought).toHaveBeenCalledTimes(1);
    expect(onThought).toHaveBeenCalledWith("Pienso abrir bajo.");
  });

  it("apikey: rechaza si no usa la suscripción", async () => {
    await expect(run("apikey")).rejects.toThrow("suscripción");
  });
  it("tool: rechaza otra herramienta", async () => {
    await expect(run("tool")).rejects.toThrow("herramienta");
  });
  it("error: rechaza un resultado con error", async () => {
    await expect(run("error")).rejects.toThrow();
  });
  it("invalid: rechaza lo que no cumple el esquema", async () => {
    await expect(run("invalid")).rejects.toThrow();
  });
  it("hang: vence el tiempo", async () => {
    const t = Date.now();
    await expect(run("hang", { timeoutMs: 300 })).rejects.toThrow("tiempo");
    expect(Date.now() - t).toBeLessThan(2000);
  });
  it("stderr: el mensaje incluye la cola de stderr", async () => {
    await expect(run("stderr")).rejects.toThrow("boom: schema invalido");
  });
  it("un onThought que lanza no deja la promesa colgada", async () => {
    const t = Date.now();
    await expect(run("ok", { onThought: () => { throw new Error("x"); } })).resolves.toBeTruthy();
    expect(Date.now() - t).toBeLessThan(2000);
  });
  it("comando inexistente: rechaza rápido", async () => {
    const t = Date.now();
    await expect(createClaudeCodeLlm({ command: "/no/existe/claude" }).structured({ system: "s", user: "u", schema })).rejects.toThrow();
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it("entorno, args y cwd aislados", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "x");
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "y");
    for (const k of ["ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) vi.stubEnv(k, "z");
    const p = join(dir, `d${n++}.json`);
    await run("ok", {}, p);
    const d = dumpOf(p);
    expect(d.env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(d.env.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
    for (const k of ["ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) expect(d.env[k]).toBeUndefined();
    const js = JSON.parse(d.argv[d.argv.indexOf("--json-schema") + 1]);
    expect(js.$schema).toBeUndefined();
    expect(js.type).toBe("object");
    for (const a of ["--setting-sources", "", "--tools", "--json-schema", "--system-prompt-file"]) expect(d.argv).toContain(a);
    expect(existsSync(d.cwd)).toBe(false);
  });

  it("paralelo: carpetas distintas y borradas", async () => {
    const ps = [0, 1, 2].map(() => join(dir, `d${n++}.json`));
    await Promise.all(ps.map((p) => run("ok", {}, p)));
    const cwds = ps.map((p) => dumpOf(p).cwd);
    expect(new Set(cwds).size).toBe(3);
    for (const c of cwds) expect(existsSync(c)).toBe(false);
  });
});

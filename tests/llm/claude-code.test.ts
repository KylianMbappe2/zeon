import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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

// Ad-hoc fake CLI: `body` runs once stdin ends, with out/init/say/result/sleep helpers in scope.
const runBody = (body: string, opts: Record<string, unknown> = {}) => {
  const f = join(dir, `fake${n++}.mjs`);
  writeFileSync(
    f,
    `import { spawn } from "node:child_process";
const out = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
const init = (tools = ["StructuredOutput"]) => out({ type: "system", subtype: "init", apiKeySource: "none", tools });
const say = (content) => out({ type: "assistant", message: { content } });
const text = (t) => say([{ type: "text", text: t }]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.stdin.resume();
process.stdin.on("end", async () => { ${body} });`,
  );
  return createClaudeCodeLlm({ command: process.execPath, args: [f], ...opts }).structured({ system: "reglas", user: "hola", schema });
};
// Grandchild that keeps writing to our stdout after the CLI itself is killed.
const orphan = (lines: string) =>
  `spawn(process.execPath, ["-e", ${JSON.stringify(`const t=(x)=>process.stdout.write(JSON.stringify({type:"assistant",message:{content:[{type:"text",text:x}]}})+"\\n");setTimeout(()=>{${lines}},500)`)}], { stdio: ["ignore", "inherit", "inherit"] }); await sleep(10000);`;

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
  it("una herramienta permitida pasa y su resultado se entrega; otra se rechaza", async () => {
    const onToolResult = vi.fn();
    const use = (name: string) => `init(["StructuredOutput", "WebSearch"]); say([{ type: "tool_use", name: "${name}", input: {} }]); out({ type: "user", message: { content: [{ type: "tool_result", content: "visto" }] } }); out({ type: "result", subtype: "success", is_error: false, structured_output: { offer: 1, message: "m" } });`;
    await expect(runBody(use("WebSearch"), { tools: ["WebSearch"], onToolResult })).resolves.toEqual({ offer: 1, message: "m" });
    expect(onToolResult).toHaveBeenCalledWith("visto");
    await expect(runBody(use("Bash"), { tools: ["WebSearch"] })).rejects.toThrow("herramienta");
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

  it("tras vencer el tiempo no se reportan más pensamientos", async () => {
    const onThought = vi.fn();
    await expect(runBody(`init(); ${orphan('t("a");t("b");t("c");')}`, { onThought, timeoutMs: 200 })).rejects.toThrow("tiempo");
    await new Promise((r) => setTimeout(r, 900));
    expect(onThought).not.toHaveBeenCalled();
  });

  it("tras exceder el límite de salida no se reportan más pensamientos", async () => {
    const onThought = vi.fn();
    const big = `process.stdout.write("x".repeat(5 * 1024 * 1024) + "\\n");`;
    await expect(runBody(`init(); ${big} ${orphan('t("a");t("b");t("c");')}`, { onThought })).rejects.toThrow("límite");
    await new Promise((r) => setTimeout(r, 900));
    expect(onThought).not.toHaveBeenCalled();
  });

  it("texto y StructuredOutput en el mismo mensaje: el texto llega a onThought", async () => {
    const onThought = vi.fn();
    await expect(
      runBody(
        `init(); say([{ type: "text", text: "Pienso A." }, { type: "tool_use", name: "StructuredOutput", input: {} }]);
         out({ type: "result", subtype: "success", is_error: false, structured_output: { offer: 1, message: "m" } });`,
        { onThought },
      ),
    ).resolves.toEqual({ offer: 1, message: "m" });
    expect(onThought).toHaveBeenCalledWith("Pienso A.");
  });

  it("la cola de stderr no parte caracteres multibyte", async () => {
    // "é" split across two writes, then a boundary that lands inside an emoji.
    const body = `const e = Buffer.from("é"); process.stderr.write(Buffer.concat([Buffer.from("a".repeat(5)), e.subarray(0, 1)])); await sleep(50);
      process.stderr.write(Buffer.concat([e.subarray(1), Buffer.from("ñ" + "😀".repeat(600) + "!")])); await sleep(50); process.exit(1);`;
    const err = await runBody(body).catch((e) => e as Error);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain("\uFFFD");
    expect((err as Error).message).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
  });

  it("init con herramientas distintas de [StructuredOutput] rechaza", async () => {
    await expect(runBody(`init(["StructuredOutput", "Bash"]);`)).rejects.toThrow("herramienta");
    await expect(runBody(`init([]);`)).rejects.toThrow("herramienta");
  });

  it("salida de más de 4 MiB rechaza", async () => {
    await expect(runBody(`init(); process.stdout.write("x".repeat(5 * 1024 * 1024) + "\\n"); await sleep(3000);`)).rejects.toThrow("límite");
  });

  it("el proceso cierra sin resultado: rechaza", async () => {
    await expect(runBody(`init(); text("hmm");`)).rejects.toThrow("sin dar una respuesta");
  });

  it("args de aislamiento y archivo de reglas con modo 0600", async () => {
    const p = join(dir, `argv${n++}.json`);
    const mode = join(dir, `mode${n++}.txt`);
    const body = `const a = process.argv.slice(2); const f = a[a.indexOf("--system-prompt-file") + 1];
      const fs = await import("node:fs"); fs.writeFileSync(${JSON.stringify(p)}, JSON.stringify(a)); fs.writeFileSync(${JSON.stringify(mode)}, (fs.statSync(f).mode & 0o777).toString(8));
      init(); say([{ type: "tool_use", name: "StructuredOutput", input: {} }]);
      out({ type: "result", subtype: "success", is_error: false, structured_output: { offer: 1, message: "m" } });`;
    await runBody(body);
    const argv: string[] = dumpOf(p);
    for (const a of ["--strict-mcp-config", "--no-session-persistence", "--model"]) expect(argv).toContain(a);
    expect(readFileSync(mode, "utf8")).toBe("600");
  });
});

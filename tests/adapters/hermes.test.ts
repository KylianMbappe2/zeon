import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { createHermesAgent } from "../../src/adapters/hermes";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

// Fake `hermes`: records args + stdin, then runs `body` (JS) to print JSONL.
function fake(body: string) {
  const dir = mkdtempSync(join(tmpdir(), "zeon-fake-hermes-"));
  dirs.push(dir);
  const bin = join(dir, "hermes");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("fs");
let stdin = "";
process.stdin.on("data", (d) => (stdin += d));
process.stdin.on("end", () => {
  fs.writeFileSync(${JSON.stringify(join(dir, "seen.json"))}, JSON.stringify({ args: process.argv.slice(2), stdin }));
  const out = (o) => console.log(JSON.stringify(o));
  ${body}
});
`,
  );
  chmodSync(bin, 0o755);
  const agent = (timeoutMs?: number) => createHermesAgent({ id: "luis", provider: "P", model: "M", bin, timeoutMs });
  return { agent, seen: () => JSON.parse(readFileSync(join(dir, "seen.json"), "utf8")) };
}

describe("createHermesAgent", () => {
  it("returns the result text", async () => {
    const f = fake(`out({type:"system",subtype:"init"}); out({type:"result",exit_code:0,text:'{"slots":[]}'});`);
    const a = f.agent();
    expect(a.vendor).toBe("hermes");
    await expect(a.ask("hola")).resolves.toBe('{"slots":[]}');
    expect(f.seen()).toEqual({
      args: ["chat", "--query-file", "-", "--format", "stream-json", "--safe-mode", "--ignore-rules", "--max-turns", "1", "--provider", "P", "--model", "M", "-t", "todo"],
      stdin: "hola",
    });
  });

  it("fails closed on any tool call", async () => {
    const f = fake(`out({type:"tool_use",name:"terminal"}); setTimeout(() => out({type:"result",exit_code:0,text:"x"}), 2000);`);
    const t = Date.now();
    await expect(f.agent().ask("p")).rejects.toThrow(/herramienta/);
    expect(Date.now() - t).toBeLessThan(1500); // child killed, did not wait for the late result
  });

  it("rejects on error or non-zero exit_code", async () => {
    await expect(fake(`out({type:"result",exit_code:1,text:"",error:"sin modelo"});`).agent().ask("p")).rejects.toThrow("Hermes falló: sin modelo");
    await expect(fake(`out({type:"result",exit_code:2,text:"algo"});`).agent().ask("p")).rejects.toThrow(/Hermes salió con 2/);
    await expect(fake(`out({type:"result",exit_code:0,text:""});`).agent().ask("p")).rejects.toThrow("Hermes no devolvió texto");
  });

  it("rejects when the process exits without a result, with the stderr tail", async () => {
    await expect(fake(`console.error("kaboom"); out({type:"system",subtype:"init"});`).agent().ask("p")).rejects.toThrow(/kaboom/);
  });

  it("rejects after timeoutMs", async () => {
    await expect(fake(`setTimeout(() => {}, 5000);`).agent(200).ask("p")).rejects.toThrow(/tiempo/);
  });

  // A grandchild in the same process group must die with the run (pid probe: signal 0 throws ESRCH).
  const gone = async (pid: number) => {
    for (let i = 0; i < 40; i++) {
      try { process.kill(pid, 0); } catch { return true; }
      await new Promise((r) => setTimeout(r, 50));
    }
    return false;
  };
  const withGrandchild = (after: string) => {
    const pidFile = join(tmpdir(), `zeon-gc-${process.pid}-${Math.random().toString(36).slice(2)}`);
    dirs.push(pidFile);
    const body = `const gc = require("child_process").spawn("node", ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
      fs.writeFileSync(${JSON.stringify(pidFile)}, String(gc.pid));
      setTimeout(() => { ${after} }, 300);`;
    return { f: fake(body), pid: () => Number(readFileSync(pidFile, "utf8")), exists: () => existsSync(pidFile) };
  };

  it("kills the grandchild on a tool call", async () => {
    const g = withGrandchild(`out({type:"tool_use",name:"terminal"});`);
    await expect(g.f.agent().ask("p")).rejects.toThrow(/herramienta/);
    expect(await gone(g.pid())).toBe(true);
  });

  it("kills the grandchild on timeout", async () => {
    const g = withGrandchild(`setTimeout(() => {}, 5000);`);
    await expect(g.f.agent(1500).ask("p")).rejects.toThrow(/tiempo/);
    expect(await gone(g.pid())).toBe(true);
  });

  it("does not pass paid-api credentials to the child", async () => {
    const keys = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "OPENAI_API_KEY", "OPENROUTER_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "XAI_API_KEY", "DEEPSEEK_API_KEY"];
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    keys.forEach((k) => (process.env[k] = "secret"));
    try {
      const text = await fake(`out({type:"result",exit_code:0,text:JSON.stringify(process.env)});`).agent().ask("p");
      const env = JSON.parse(text);
      for (const k of keys) expect(env[k]).toBeUndefined();
      expect(env.HOME).toBe(process.env.HOME);
      expect(env.PATH).toBe(process.env.PATH);
    } finally {
      for (const k of keys) {
        if (saved[k] === undefined) Reflect.deleteProperty(process.env, k);
        else process.env[k] = saved[k];
      }
    }
  });
});

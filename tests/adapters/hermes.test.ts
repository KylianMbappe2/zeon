import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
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
    await expect(fake(`out({type:"result",exit_code:1,text:"",error:"sin modelo"});`).agent().ask("p")).rejects.toThrow(/sin modelo/);
    await expect(fake(`out({type:"result",exit_code:2,text:"algo"});`).agent().ask("p")).rejects.toThrow(/2/);
    await expect(fake(`out({type:"result",exit_code:0,text:""});`).agent().ask("p")).rejects.toThrow();
  });

  it("rejects when the process exits without a result, with the stderr tail", async () => {
    await expect(fake(`console.error("kaboom"); out({type:"system",subtype:"init"});`).agent().ask("p")).rejects.toThrow(/kaboom/);
  });

  it("rejects after timeoutMs", async () => {
    await expect(fake(`setTimeout(() => {}, 5000);`).agent(200).ask("p")).rejects.toThrow(/tiempo/);
  });
});

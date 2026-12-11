import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentId } from "../core/protocol";
import type { HomeAgent } from "./home-agent";

/** Final assistant text of one `muse exec --json` run. */
export function parseMuseJsonl(stdout: string): string {
  const events = stdout
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as { payload_type: string; payload: { text?: string | null; terminal?: string } });
  const end = events.find((e) => e.payload_type.startsWith("run.terminal."));
  if (end?.payload.terminal !== "completed") throw new Error(`muse no terminó bien: ${end?.payload.terminal ?? "sin evento final"}`);
  const text = end.payload.text || events.filter((e) => e.payload_type === "run.output.delta").map((e) => e.payload.text).join("");
  if (!text) throw new Error("muse no devolvió texto");
  return text;
}

export function createMuseAgent(opts: { id: AgentId; authPath: string; preset: string }): HomeAgent {
  return {
    id: opts.id,
    vendor: "muse",
    ask(prompt) {
      // Neutral cwd so Muse does not treat this repo as its workspace.
      const dir = mkdtempSync(join(tmpdir(), "zeon-muse-"));
      const promptFile = join(dir, "prompt.txt");
      writeFileSync(promptFile, prompt);
      return new Promise((resolve, reject) => {
        const child = spawn("muse", ["exec", "--json", "--reasoning-effort", "low", "--preset", opts.preset, "--prompt-file", promptFile], {
          cwd: dir,
          env: { ...process.env, MUSE_AUTH_PATH: opts.authPath },
          timeout: 60_000, // kill runs the Embassy already gave up on
        });
        let out = "";
        let err = "";
        child.stdout.on("data", (d) => (out += d));
        child.stderr.on("data", (d) => (err += d));
        child.on("error", reject);
        child.on("close", (code) => {
          rmSync(dir, { recursive: true, force: true });
          if (code !== 0) return reject(new Error(`muse salió con ${code}: ${err.slice(-300)}`));
          try {
            resolve(parseMuseJsonl(out));
          } catch (e) {
            reject(e);
          }
        });
      });
    },
  };
}
